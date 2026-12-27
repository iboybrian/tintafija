-- Fase 4: comprobantes, vencimientos, correos y recordatorios.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Bandeja de salida. La clave única hace que un aviso nunca se encole dos veces.
create table correos (
  id uuid primary key default gen_random_uuid(),
  cita_id uuid not null references citas (id) on delete cascade,
  tipo text not null,
  clave text not null unique,
  motivo text, -- motivo y plazo como estaban al encolar: la cita puede cambiar antes de enviar
  vence_en timestamptz,
  creado_en timestamptz not null default now(),
  intentos int not null default 0,
  tomado_en timestamptz,
  enviado_en timestamptz,
  error text
);
create index on correos (cita_id);
create index on correos (creado_en) where enviado_en is null;
alter table correos enable row level security; -- sin políticas: solo el servidor
revoke all on correos from anon, authenticated;
grant all on correos to service_role;

create function registrar_comprobante(p_token uuid, p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.citas;
begin
  select * into c from public.citas where token = p_token for update;
  if c.id is null then raise exception 'Este link no es válido.'; end if;
  if c.estado = 'vencida' or (c.estado = 'pendiente' and c.vence_en <= now()) then
    raise exception 'El plazo venció y el horario se liberó. Haz una nueva reserva.';
  elsif c.estado not in ('pendiente', 'en_revision') then
    raise exception 'Esta cita ya no necesita comprobante.';
  elsif (select count(*) from public.comprobantes where cita_id = c.id) >= 10 then
    raise exception 'Ya subiste demasiados comprobantes. Escríbele al estudio por WhatsApp.';
  end if;
  update public.comprobantes set estado = 'reemplazado' where cita_id = c.id and estado = 'en_revision';
  insert into public.comprobantes (estudio_id, cita_id, path) values (c.estudio_id, c.id, p_path);
  update public.citas set estado = 'en_revision', vence_en = null, motivo_rechazo = null where id = c.id;
end $$;

-- Cada cambio de la cita decide qué correo toca, venga de donde venga.
create function encolar_correos() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_tipo text;
begin
  if tg_op = 'UPDATE' and (new.estado = 'cancelada' or new.inicio <> old.inicio) then
    delete from public.correos where cita_id = new.id and enviado_en is null and tipo like 'recordatorio%';
  end if;
  if tg_op = 'INSERT' then
    v_tipo := case new.estado when 'pendiente' then 'reserva' when 'confirmada' then 'confirmada' end;
  elsif new.estado is distinct from old.estado then
    v_tipo := case
      when new.estado = 'en_revision' then 'comprobante' -- para el dueño
      when new.estado = 'confirmada' and old.estado in ('pendiente', 'en_revision') then 'confirmada'
      when new.estado = 'pendiente' then 'rechazado'
      when new.estado = 'cancelada' then 'cancelada' end;
  elsif new.inicio <> old.inicio or new.tatuador_id <> old.tatuador_id then
    v_tipo := 'reprogramada';
  end if;
  if v_tipo is not null and (v_tipo = 'comprobante' or (new.cliente_correo is not null and new.inicio > now())) then
    insert into public.correos (cita_id, tipo, clave, motivo, vence_en)
    values (new.id, v_tipo, v_tipo || ':' || new.id || ':' || pg_catalog.clock_timestamp(), new.motivo_rechazo, new.vence_en);
  end if;
  return null;
end $$;
create trigger encolar_correos after insert or update on citas
  for each row execute function encolar_correos();

-- Solo recuerda citas confirmadas antes de que empezara la ventana: confirmar a 30 horas no dispara el de 48.
create function encolar_recordatorios() returns void
language sql security definer set search_path = '' as $$
  insert into public.correos (cita_id, tipo, clave)
  select c.id, r.tipo, r.tipo || ':' || c.id || ':' || c.inicio
  from public.citas c
  cross join (values ('recordatorio_48', interval '48 hours', interval '3 hours'),
                     ('recordatorio_3', interval '3 hours', interval '0')) r(tipo, antes, hasta)
  where c.estado = 'confirmada' and c.cliente_correo is not null
    and now() >= c.inicio - r.antes and now() < c.inicio - r.hasta
    and c.confirmada_en <= c.inicio - r.antes
  on conflict (clave) do nothing
$$;

-- Reintenta con esperas de 4, 8, 16... minutos, por si se agotó la cuota diaria. Un recordatorio tardío ya no sirve.
create function correos_listos() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select k.id from public.correos k join public.citas c on c.id = k.cita_id
  where k.enviado_en is null and k.intentos < 9
    and (k.tomado_en is null or k.tomado_en < now() - interval '2 minutes' * power(2, k.intentos))
    and (k.tipo not like 'recordatorio%' or (c.estado = 'confirmada' and c.inicio > now()))
  order by k.creado_en
$$;

create function tomar_correos(p_max int) returns table (
  id uuid, tipo text, para text, estudio text, estudio_whatsapp text, zona_horaria text, moneda text, cliente text,
  tatuador text, servicio text, inicio timestamptz, anticipo numeric, vence_en timestamptz, motivo text,
  cita_id uuid, token uuid
)
language sql security definer set search_path = '' as $$
  with lote as (
    update public.correos set tomado_en = now(), intentos = intentos + 1
    where correos.id in (
      select k.id from public.correos k
      where k.id in (select public.correos_listos())
        -- se revisa sobre la fila ya bloqueada: si otro envío la acaba de tomar, no se repite
        and k.enviado_en is null and (k.tomado_en is null or k.tomado_en < now() - interval '2 minutes')
      order by k.creado_en limit p_max for update skip locked)
    returning correos.id, correos.tipo, correos.cita_id, correos.motivo, correos.vence_en
  )
  select l.id, l.tipo, case when l.tipo = 'comprobante' then u.email else c.cliente_correo end,
    e.nombre, e.whatsapp, e.zona_horaria, e.moneda, c.cliente_nombre, t.nombre, s.nombre, c.inicio, c.anticipo,
    l.vence_en, l.motivo, c.id, c.token
  from lote l
  join public.citas c on c.id = l.cita_id
  join public.estudios e on e.id = c.estudio_id
  join public.tatuadores t on t.id = c.tatuador_id
  join public.servicios s on s.id = c.servicio_id
  join auth.users u on u.id = e.dueno_id
$$;

-- Archivos de citas de hace más de 90 días. El borrado real lo hace la Edge Function con la API de Storage.
create function archivos_viejos() returns table (path text)
language sql stable security definer set search_path = '' as $$
  select c.foto_path from public.citas c where c.foto_path is not null and c.inicio < now() - interval '90 days'
  union all
  select p.path from public.comprobantes p join public.citas c on c.id = p.cita_id
  where p.path is not null and c.inicio < now() - interval '90 days'
  limit 100
$$;

create function olvidar_archivos(p_paths text[]) returns void
language sql security definer set search_path = '' as $$
  update public.citas set foto_path = null where foto_path = any (p_paths);
  update public.comprobantes set path = null where path = any (p_paths);
$$;

-- La URL y el secreto viven en Vault (ver README). Sin ellos no se llama a nada.
create function llamar_tareas(p_tarea text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secreto text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secreto from vault.decrypted_secrets where name = 'tareas_secret';
  if v_url is null or v_secreto is null then
    raise warning 'Faltan project_url o tareas_secret en Vault: no salen correos.';
    return;
  end if;
  perform net.http_post(
    url := v_url || '/functions/v1/tareas',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-tareas-secret', v_secreto),
    body := jsonb_build_object('tarea', p_tarea), timeout_milliseconds := 30000);
end $$;

create function cada_minuto() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.liberar_vencidas();
  perform public.encolar_recordatorios();
  if exists (select 1 from public.correos_listos()) then
    perform public.llamar_tareas('correos');
  end if;
end $$;

create function cada_dia() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.limites where ventana < now() - interval '2 days';
  delete from cron.job_run_details where end_time < now() - interval '3 days';
  perform public.llamar_tareas('archivos');
end $$;

select cron.schedule('tintafija-minuto', '* * * * *', 'select public.cada_minuto()');
select cron.schedule('tintafija-dia', '0 9 * * *', 'select public.cada_dia()');

grant execute on all functions in schema public to service_role;
