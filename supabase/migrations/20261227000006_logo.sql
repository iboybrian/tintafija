-- Logo del estudio. Es público porque va dentro de los correos. Un solo archivo por estudio: <id>/logo.png.
alter table estudios add column logo_en timestamptz; -- cuándo se subió; null si no hay
grant update (logo_en) on estudios to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 1048576, array['image/png']);
create policy "dueno maneja su logo" on storage.objects for all to authenticated
  using (bucket_id = 'logos' and name = (select public.mi_estudio())::text || '/logo.png')
  with check (bucket_id = 'logos' and name = (select public.mi_estudio())::text || '/logo.png');

-- Igual que antes, más el logo. Cambiar las columnas que devuelve obliga a crearla de nuevo.
drop function tomar_correos(int);
create function tomar_correos(p_max int) returns table (
  id uuid, tipo text, para text, estudio text, estudio_whatsapp text, zona_horaria text, moneda text, cliente text,
  tatuador text, servicio text, inicio timestamptz, anticipo numeric, vence_en timestamptz, motivo text,
  cita_id uuid, token uuid, logo text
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
    l.vence_en, l.motivo, c.id, c.token,
    e.id || '/logo.png?v=' || floor(extract(epoch from e.logo_en))::bigint
  from lote l
  join public.citas c on c.id = l.cita_id
  join public.estudios e on e.id = c.estudio_id
  join public.tatuadores t on t.id = c.tatuador_id
  join public.servicios s on s.id = c.servicio_id
  join auth.users u on u.id = e.dueno_id
$$;
revoke execute on function tomar_correos(int) from public, anon, authenticated;
grant execute on function tomar_correos(int) to service_role;
