-- Métodos de pago del estudio. El cliente los ve en el link de su cita y paga directo al estudio.
create table metodos_pago (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references estudios (id) on delete cascade,
  nombre text not null check (char_length(trim(nombre)) between 2 and 60),
  cuenta text check (char_length(cuenta) <= 80), -- lo que el cliente copia: cuenta, teléfono o correo
  titular text check (char_length(titular) <= 120),
  detalle text check (char_length(detalle) <= 300),
  link text check (link ~ '^https://[^\s]+$' and char_length(link) <= 500),
  creado_en timestamptz not null default now(),
  check (num_nonnulls(cuenta, detalle, link) > 0)
);
create index on metodos_pago (estudio_id);
alter table metodos_pago enable row level security;
revoke all on metodos_pago from anon, authenticated;
grant select, insert, update, delete on metodos_pago to authenticated;
grant all on metodos_pago to service_role;
create policy dueno on metodos_pago for all to authenticated
  using (estudio_id = (select mi_estudio())) with check (estudio_id = (select mi_estudio()));

insert into metodos_pago (estudio_id, nombre, link)
  select id, 'Link de pago', link_pago from estudios where link_pago is not null;
alter table estudios drop column link_pago;

-- Hasta 4 fotos de referencia por cita, en vez de una.
alter table citas add column fotos text[] not null default '{}' check (cardinality(fotos) <= 4);
update citas set fotos = array[foto_path] where foto_path is not null;
alter table citas drop column foto_path;

create or replace function archivos_viejos() returns table (path text)
language sql stable security definer set search_path = '' as $$
  select unnest(c.fotos) from public.citas c where c.inicio < now() - interval '90 days'
  union all
  select p.path from public.comprobantes p join public.citas c on c.id = p.cita_id
  where p.path is not null and c.inicio < now() - interval '90 days'
  limit 100
$$;

create or replace function olvidar_archivos(p_paths text[]) returns void
language sql security definer set search_path = '' as $$
  -- quita solo las borradas: el lote de 100 puede partir las fotos de una cita
  update public.citas set fotos = array(select f from unnest(fotos) f where f <> all (p_paths)) where fotos && p_paths;
  update public.comprobantes set path = null where path = any (p_paths);
$$;

-- Igual que antes, pero recibe varias fotos. Cambiar el tipo de un parámetro obliga a crearla de nuevo.
drop function reservar(uuid, uuid, uuid, timestamptz, text, text, text, text, text, text, text, boolean, boolean);
create function reservar(
  p_estudio uuid, p_tatuador uuid, p_servicio uuid, p_inicio timestamptz,
  p_nombre text, p_whatsapp text, p_correo text, p_zona text, p_tamano text, p_descripcion text,
  p_fotos text[], p_mayor_edad boolean, p_acepta_politica boolean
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
    cliente_whatsapp, cliente_correo, zona_cuerpo, tamano, descripcion, fotos, mayor_edad, politica_aceptada, anticipo)
  values (e.id, p_tatuador, s.id, p_inicio, p_inicio + make_interval(mins => s.duracion_min), 'publica',
    least(now() + make_interval(hours => e.horas_bloqueo), p_inicio), trim(p_nombre), v_whatsapp, v_correo,
    nullif(trim(p_zona), ''), nullif(trim(p_tamano), ''), nullif(trim(p_descripcion), ''), p_fotos,
    true, e.politica_anticipo, s.anticipo)
  returning token into v_token;
  return v_token;
end $$;
revoke execute on function reservar(uuid, uuid, uuid, timestamptz, text, text, text, text, text, text, text[], boolean, boolean)
  from public, anon, authenticated;
grant execute on function reservar(uuid, uuid, uuid, timestamptz, text, text, text, text, text, text, text[], boolean, boolean) to service_role;
