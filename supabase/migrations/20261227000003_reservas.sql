-- Fase 3: disponibilidad, reserva pública y límite de solicitudes. Solo las llama la Edge Function.

create table limites (
  clave text not null,
  ventana timestamptz not null,
  cuenta int not null default 1,
  primary key (clave, ventana)
);
alter table limites enable row level security; -- sin políticas: nadie entra por la API
revoke all on limites from anon, authenticated;
grant all on limites to service_role;

-- Devuelve false cuando la clave ya gastó su cuota en la ventana actual.
create function consumir_limite(p_clave text, p_max int, p_segundos int) returns boolean
language sql security definer set search_path = '' as $$
  insert into public.limites as l (clave, ventana)
  values (p_clave, to_timestamp(floor(extract(epoch from now()) / p_segundos) * p_segundos))
  on conflict (clave, ventana) do update set cuenta = l.cuenta + 1
  returning cuenta <= p_max
$$;

-- Horarios cada 30 minutos, con 3 horas de anticipación mínima y hasta 60 días adelante.
create function horarios_libres(p_tatuador uuid, p_servicio uuid, p_desde date, p_dias int)
returns table (inicio timestamptz)
language sql stable security definer set search_path = '' as $$
  select x.inicio
  from public.tatuadores t
  join public.estudios e on e.id = t.estudio_id
  join public.servicios s on s.id = p_servicio and s.estudio_id = t.estudio_id and s.activo
  cross join lateral generate_series(0, least(p_dias, 62) - 1) n
  cross join lateral (select p_desde + n as dia) d
  join public.horarios h on h.tatuador_id = t.id and h.dia_semana = extract(dow from d.dia)
  cross join lateral generate_series(
    d.dia + h.abre, d.dia + h.cierra - make_interval(mins => s.duracion_min), interval '30 minutes') g(hora_local)
  cross join lateral (select g.hora_local at time zone e.zona_horaria as inicio) x
  where t.id = p_tatuador and t.activo
    and x.inicio >= now() + interval '3 hours'
    and d.dia <= (now() at time zone e.zona_horaria)::date + 60
    and not exists (
      select 1 from public.dias_libres l
      where l.estudio_id = t.estudio_id and (l.tatuador_id is null or l.tatuador_id = t.id)
        and d.dia between l.desde and l.hasta)
    and not exists (
      select 1 from public.citas c
      where c.tatuador_id = t.id
        and (c.estado in ('en_revision', 'confirmada', 'llego') or (c.estado = 'pendiente' and c.vence_en > now()))
        and tstzrange(c.inicio, c.fin) && tstzrange(x.inicio, x.inicio + make_interval(mins => s.duracion_min)))
  order by x.inicio
$$;

create function reservar(
  p_estudio uuid, p_tatuador uuid, p_servicio uuid, p_inicio timestamptz,
  p_nombre text, p_whatsapp text, p_correo text, p_zona text, p_tamano text, p_descripcion text,
  p_foto_path text, p_mayor_edad boolean, p_acepta_politica boolean
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  e public.estudios; s public.servicios; v_whatsapp text; v_correo text := lower(trim(p_correo)); v_token uuid;
begin
  select * into e from public.estudios where id = p_estudio;
  if e.id is null then raise exception 'Este estudio no existe.'; end if;
  if e.es_demo then raise exception 'Este es un estudio de ejemplo y no recibe reservas.'; end if;
  if p_mayor_edad is not true then raise exception 'Debes ser mayor de 18 años para reservar.'; end if;
  if p_acepta_politica is not true then raise exception 'Debes aceptar la política de anticipo.'; end if;
  select * into s from public.servicios where id = p_servicio and estudio_id = e.id;
  v_whatsapp := public.limpiar_whatsapp(p_whatsapp, e.zona_horaria);

  perform public.liberar_vencidas();
  -- Evita que una persona acapare la agenda; el candado cubre dos envíos simultáneos.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(e.id::text));
  if (select count(*) from public.citas where estudio_id = e.id and estado = 'pendiente'
      and (cliente_whatsapp = v_whatsapp or cliente_correo = v_correo)) >= 2 then
    raise exception 'Ya tienes 2 reservas pendientes de anticipo en este estudio.';
  end if;
  if not exists (
    select 1 from public.horarios_libres(p_tatuador, s.id, (p_inicio at time zone e.zona_horaria)::date, 1) h
    where h.inicio = p_inicio
  ) then
    raise exception 'Ese horario ya no está disponible. Elige otro.';
  end if;

  insert into public.citas (estudio_id, tatuador_id, servicio_id, inicio, fin, origen, vence_en, cliente_nombre,
    cliente_whatsapp, cliente_correo, zona_cuerpo, tamano, descripcion, foto_path, mayor_edad, politica_aceptada, anticipo)
  values (e.id, p_tatuador, s.id, p_inicio, p_inicio + make_interval(mins => s.duracion_min), 'publica',
    least(now() + make_interval(hours => e.horas_bloqueo), p_inicio), trim(p_nombre), v_whatsapp, v_correo,
    nullif(trim(p_zona), ''), nullif(trim(p_tamano), ''), nullif(trim(p_descripcion), ''), p_foto_path,
    true, e.politica_anticipo, s.anticipo)
  returning token into v_token;
  return v_token;
end $$;

grant execute on all functions in schema public to service_role;
