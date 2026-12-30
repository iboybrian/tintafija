-- Un dueño puede escribir directo en la API valores que los formularios nunca mandan.
-- Estos cuatro detenían o frenaban el trabajo que comparten todos los estudios.

-- 1. logo_en = 'infinity' hacía fallar tomar_correos: no salía el correo de ningún estudio.
update estudios set logo_en = null where not isfinite(logo_en);
alter table estudios add constraint estudios_logo_en_finito check (isfinite(logo_en));

-- 2. Restar 48 horas a una fecha extrema da error y detenía cada_minuto. Igual que antes, pero se suma a now().
create or replace function encolar_recordatorios() returns void
language sql security definer set search_path = '' as $$
  insert into public.correos (cita_id, tipo, clave)
  select c.id, r.tipo, r.tipo || ':' || c.id || ':' || c.inicio
  from public.citas c
  cross join (values ('recordatorio_48', interval '48 hours', interval '3 hours'),
                     ('recordatorio_3', interval '3 hours', interval '0')) r(tipo, antes, hasta)
  where c.estado = 'confirmada' and c.cliente_correo is not null
    and c.inicio <= now() + r.antes and c.inicio > now() + r.hasta
    and c.confirmada_en + r.antes <= c.inicio
  on conflict (clave) do nothing
$$;

-- 3. El límite de los nombres se medía sin los espacios de las orillas, pero se guardaban todos.
update estudios set nombre = trim(nombre) where nombre <> trim(nombre);
update tatuadores set nombre = trim(nombre) where nombre <> trim(nombre);
update servicios set nombre = trim(nombre) where nombre <> trim(nombre);
update metodos_pago set nombre = trim(nombre) where nombre <> trim(nombre);
alter table estudios add constraint estudios_nombre_largo check (char_length(nombre) <= 80);
alter table tatuadores add constraint tatuadores_nombre_largo check (char_length(nombre) <= 80);
alter table servicios add constraint servicios_nombre_largo check (char_length(nombre) <= 80);
alter table metodos_pago add constraint metodos_pago_nombre_largo check (char_length(nombre) <= 60);

-- 4. Limpiar un número de un millón de letras tarda un segundo, con filas de otros estudios bloqueadas.
-- Uno tan largo queda vacío y lo rechaza la revisión de formato de siempre.
create or replace function limpiar_whatsapp(numero text, zona text) returns text
language sql immutable set search_path = '' as $$
  select case when zona = 'America/Guatemala' and length(d) = 8 then '502' || d else d end
  from (select case when length(numero) > 40 then '' else regexp_replace(coalesce(numero, ''), '\D', '', 'g') end as d) x
$$;
