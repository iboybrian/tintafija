-- Fase 1: tablas, restricciones, RLS y bucket privado.
create extension if not exists btree_gist with schema extensions;

create type estado_cita as enum
  ('pendiente', 'en_revision', 'confirmada', 'llego', 'no_llego', 'cancelada', 'vencida');

create type estado_comprobante as enum ('en_revision', 'aprobado', 'rechazado', 'reemplazado');

-- Los números de 8 dígitos son de Guatemala si el estudio está en esa zona horaria.
create function limpiar_whatsapp(numero text, zona text) returns text
language sql immutable set search_path = '' as $$
  select case when zona = 'America/Guatemala' and length(d) = 8 then '502' || d else d end
  from (select regexp_replace(coalesce(numero, ''), '\D', '', 'g') as d) x
$$;

create table estudios (
  id uuid primary key default gen_random_uuid(),
  dueno_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null check (char_length(trim(nombre)) between 2 and 80),
  slug text not null unique check (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 40
    and slug not in ('panel', 'entrar', 'registro', 'recuperar', 'nueva-clave', 'cita', 'assets',
                     'api', 'admin', 'ayuda', 'precio', 'precios', 'privacidad', 'terminos')
  ),
  whatsapp text not null check (whatsapp ~ '^[0-9]{10,15}$'),
  zona_horaria text not null default 'America/Guatemala',
  moneda text not null default 'GTQ' check (moneda ~ '^[A-Z]{3}$'),
  instrucciones_pago text not null default '' check (char_length(instrucciones_pago) <= 2000),
  link_pago text check (link_pago ~ '^https://[^\s]+$' and char_length(link_pago) <= 500),
  politica_anticipo text not null check (char_length(politica_anticipo) between 10 and 2000) default
    'El anticipo aparta tu horario y se descuenta del precio final. Si no llegas a tu cita, el anticipo no se devuelve.',
  horas_bloqueo int not null default 24 check (horas_bloqueo between 1 and 168),
  es_demo boolean not null default false,
  creado_en timestamptz not null default now()
);

create function preparar_estudio() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.zona_horaria) then
    raise exception 'Esa zona horaria no existe.';
  end if;
  new.whatsapp := public.limpiar_whatsapp(new.whatsapp, new.zona_horaria);
  return new;
end $$;
create trigger preparar_estudio before insert or update on estudios
  for each row execute function preparar_estudio();

-- unique (id, estudio_id) permite llaves foráneas compuestas: nadie puede enlazar filas de otro estudio.
create table tatuadores (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references estudios (id) on delete cascade,
  nombre text not null check (char_length(trim(nombre)) between 2 and 80),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (id, estudio_id)
);
create index on tatuadores (estudio_id);

create table horarios (
  estudio_id uuid not null,
  tatuador_id uuid not null,
  dia_semana int not null check (dia_semana between 0 and 6), -- 0 = domingo
  abre time not null,
  cierra time not null,
  primary key (tatuador_id, dia_semana),
  check (cierra > abre),
  foreign key (tatuador_id, estudio_id) references tatuadores (id, estudio_id) on delete cascade
);

create table dias_libres (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references estudios (id) on delete cascade,
  tatuador_id uuid, -- null = todo el estudio
  desde date not null,
  hasta date not null,
  motivo text check (char_length(motivo) <= 120),
  check (hasta >= desde),
  foreign key (tatuador_id, estudio_id) references tatuadores (id, estudio_id) on delete cascade
);
create index on dias_libres (estudio_id);

create table servicios (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references estudios (id) on delete cascade,
  nombre text not null check (char_length(trim(nombre)) between 2 and 80),
  duracion_min int not null check (duracion_min between 15 and 720),
  anticipo numeric(10, 2) not null check (anticipo >= 0),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (id, estudio_id)
);
create index on servicios (estudio_id);

create table citas (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references estudios (id) on delete cascade,
  tatuador_id uuid not null,
  servicio_id uuid not null,
  inicio timestamptz not null,
  fin timestamptz not null,
  estado estado_cita not null default 'pendiente',
  origen text not null check (origen in ('publica', 'manual')),
  token uuid not null unique default gen_random_uuid(), -- link privado del cliente
  cliente_nombre text not null check (char_length(trim(cliente_nombre)) between 2 and 80),
  cliente_whatsapp text not null check (cliente_whatsapp ~ '^[0-9]{10,15}$'),
  cliente_correo text check (cliente_correo ~ '^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$' and char_length(cliente_correo) <= 254),
  zona_cuerpo text check (char_length(zona_cuerpo) <= 80),
  tamano text check (char_length(tamano) <= 80),
  descripcion text check (char_length(descripcion) <= 1000),
  foto_path text,
  mayor_edad boolean not null default false,
  politica_aceptada text, -- copia del texto que aceptó el cliente
  anticipo numeric(10, 2) not null,
  anticipo_aprobado_en timestamptz,
  vence_en timestamptz,
  motivo_rechazo text check (char_length(motivo_rechazo) <= 500),
  confirmada_en timestamptz,
  creado_en timestamptz not null default now(),
  unique (id, estudio_id),
  check (fin > inicio),
  check (estado <> 'pendiente' or vence_en is not null),
  check (origen = 'manual' or (mayor_edad and politica_aceptada is not null and cliente_correo is not null)),
  foreign key (tatuador_id, estudio_id) references tatuadores (id, estudio_id),
  foreign key (servicio_id, estudio_id) references servicios (id, estudio_id),
  constraint sin_traslapes exclude using gist (
    tatuador_id with =, tstzrange(inicio, fin) with &&
  ) where (estado in ('pendiente', 'en_revision', 'confirmada', 'llego'))
);
create index on citas (estudio_id, inicio);
create index on citas (vence_en) where estado = 'pendiente';

create table comprobantes (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null,
  cita_id uuid not null,
  path text, -- null cuando el archivo ya se borró por antigüedad
  estado estado_comprobante not null default 'en_revision',
  motivo text,
  creado_en timestamptz not null default now(),
  decidido_en timestamptz,
  foreign key (cita_id, estudio_id) references citas (id, estudio_id) on delete cascade
);
create index on comprobantes (cita_id);

-- Permisos: el público (anon) no toca nada; el dueño solo ve y edita lo suyo.
revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

create function mi_estudio() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.estudios where dueno_id = (select auth.uid())
$$;

alter table estudios enable row level security;
alter table tatuadores enable row level security;
alter table horarios enable row level security;
alter table dias_libres enable row level security;
alter table servicios enable row level security;
alter table citas enable row level security;
alter table comprobantes enable row level security;

grant select on estudios, tatuadores, horarios, dias_libres, servicios, citas, comprobantes to authenticated;
grant insert (nombre, slug, whatsapp) on estudios to authenticated;
grant update (nombre, slug, whatsapp, zona_horaria, moneda, instrucciones_pago, link_pago,
              politica_anticipo, horas_bloqueo) on estudios to authenticated;
grant insert, update on tatuadores, servicios to authenticated;
grant insert, update, delete on horarios, dias_libres to authenticated;
-- citas y comprobantes solo cambian por funciones que cuidan los estados.

create policy dueno on estudios for all to authenticated
  using (dueno_id = (select auth.uid())) with check (dueno_id = (select auth.uid()));
create policy dueno on tatuadores for all to authenticated
  using (estudio_id = (select mi_estudio())) with check (estudio_id = (select mi_estudio()));
create policy dueno on horarios for all to authenticated
  using (estudio_id = (select mi_estudio())) with check (estudio_id = (select mi_estudio()));
create policy dueno on dias_libres for all to authenticated
  using (estudio_id = (select mi_estudio())) with check (estudio_id = (select mi_estudio()));
create policy dueno on servicios for all to authenticated
  using (estudio_id = (select mi_estudio())) with check (estudio_id = (select mi_estudio()));
create policy dueno on citas for select to authenticated using (estudio_id = (select mi_estudio()));
create policy dueno on comprobantes for select to authenticated using (estudio_id = (select mi_estudio()));

-- Comprobantes y fotos: bucket privado. Solo sube el servidor; el dueño solo lee su carpeta.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('privado', 'privado', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
create policy "dueno lee su carpeta" on storage.objects for select to authenticated
  using (bucket_id = 'privado' and (storage.foldername(name))[1] = (select public.mi_estudio())::text);

-- Ninguna función queda abierta al público. El permiso de fábrica a PUBLIC solo se quita sin "in schema".
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
grant execute on function mi_estudio(), limpiar_whatsapp(text, text) to authenticated;
