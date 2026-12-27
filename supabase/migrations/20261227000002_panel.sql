-- Fase 2: acciones del dueño. Toda función valida que la cita sea de su estudio.

-- Libera horarios pendientes ya vencidos. También se llama antes de reservar para no esperar a la tarea.
create function liberar_vencidas() returns int
language sql security definer set search_path = '' as $$
  with v as (
    update public.citas set estado = 'vencida' where estado = 'pendiente' and vence_en <= now() returning 1
  ) select count(*)::int from v
$$;

create function crear_cita_manual(
  p_tatuador uuid, p_servicio uuid, p_fecha date, p_hora time, p_duracion int,
  p_nombre text, p_whatsapp text, p_correo text, p_descripcion text, p_pedir_anticipo boolean
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  e public.estudios; s public.servicios; v_inicio timestamptz; v_id uuid;
begin
  select * into e from public.estudios where id = public.mi_estudio();
  select * into s from public.servicios where id = p_servicio and estudio_id = e.id;
  if s.id is null then raise exception 'Elige un servicio.'; end if;
  if p_duracion is null or p_duracion not between 15 and 720 then
    raise exception 'La duración debe estar entre 15 minutos y 12 horas.';
  end if;
  v_inicio := (p_fecha + p_hora) at time zone e.zona_horaria;
  if p_pedir_anticipo and v_inicio <= now() then
    raise exception 'Para pedir anticipo, la cita debe ser en el futuro.';
  end if;
  perform public.liberar_vencidas();
  insert into public.citas (estudio_id, tatuador_id, servicio_id, inicio, fin, origen, estado, confirmada_en,
    vence_en, cliente_nombre, cliente_whatsapp, cliente_correo, descripcion, anticipo)
  values (e.id, p_tatuador, s.id, v_inicio, v_inicio + make_interval(mins => p_duracion), 'manual',
    case when p_pedir_anticipo then 'pendiente' else 'confirmada' end::public.estado_cita,
    case when p_pedir_anticipo then null else now() end,
    case when p_pedir_anticipo then least(now() + make_interval(hours => e.horas_bloqueo), v_inicio) end,
    trim(p_nombre), public.limpiar_whatsapp(p_whatsapp, e.zona_horaria), nullif(lower(trim(p_correo)), ''),
    nullif(trim(p_descripcion), ''), case when p_pedir_anticipo then s.anticipo else 0 end)
  returning id into v_id;
  return v_id;
end $$;

-- Acepta también "pendiente": hay clientes que mandan el comprobante por WhatsApp.
create function aprobar_anticipo(p_cita uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.citas
  set estado = 'confirmada', confirmada_en = now(), anticipo_aprobado_en = now(), motivo_rechazo = null, vence_en = null
  where id = p_cita and estudio_id = public.mi_estudio() and estado in ('pendiente', 'en_revision');
  if not found then raise exception 'Esta cita ya no está esperando anticipo.'; end if;
  update public.comprobantes set estado = 'aprobado', decidido_en = now()
  where cita_id = p_cita and estado = 'en_revision';
end $$;

create function rechazar_comprobante(p_cita uuid, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Escribe el motivo para que el cliente pueda corregir.'; end if;
  update public.citas c
  set estado = 'pendiente', motivo_rechazo = trim(p_motivo),
      vence_en = least(now() + make_interval(hours => e.horas_bloqueo), c.inicio)
  from public.estudios e
  where c.id = p_cita and e.id = c.estudio_id and c.estudio_id = public.mi_estudio() and c.estado = 'en_revision';
  if not found then raise exception 'Esta cita no tiene un comprobante en revisión.'; end if;
  update public.comprobantes set estado = 'rechazado', motivo = trim(p_motivo), decidido_en = now()
  where cita_id = p_cita and estado = 'en_revision';
end $$;

create function marcar_cita(p_cita uuid, p_estado public.estado_cita) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_estado not in ('llego', 'no_llego', 'cancelada') then raise exception 'Estado no permitido.'; end if;
  update public.citas set estado = p_estado
  where id = p_cita and estudio_id = public.mi_estudio() and case
    when p_estado = 'cancelada' then estado in ('pendiente', 'en_revision', 'confirmada')
    when p_estado = 'no_llego' then estado in ('confirmada', 'llego') and inicio <= now()
    else estado in ('confirmada', 'no_llego') end;
  if not found then raise exception 'No se puede marcar así esta cita en su estado actual.'; end if;
end $$;

create function reprogramar_cita(p_cita uuid, p_tatuador uuid, p_fecha date, p_hora time, p_duracion int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_inicio timestamptz;
begin
  if p_duracion is null or p_duracion not between 15 and 720 then
    raise exception 'La duración debe estar entre 15 minutos y 12 horas.';
  end if;
  select (p_fecha + p_hora) at time zone zona_horaria into v_inicio
  from public.estudios where id = public.mi_estudio();
  if v_inicio <= now() then raise exception 'Elige una fecha futura.'; end if;
  perform public.liberar_vencidas();
  update public.citas
  set tatuador_id = p_tatuador, inicio = v_inicio, fin = v_inicio + make_interval(mins => p_duracion),
      vence_en = least(vence_en, v_inicio),
      -- cuenta como confirmada desde ahora para no mandar un recordatorio que ya no toca
      confirmada_en = case when estado = 'confirmada' then now() end
  where id = p_cita and estudio_id = public.mi_estudio() and estado in ('pendiente', 'en_revision', 'confirmada');
  if not found then raise exception 'Esta cita ya no se puede mover.'; end if;
end $$;

grant execute on function
  crear_cita_manual(uuid, uuid, date, time, int, text, text, text, text, boolean),
  aprobar_anticipo(uuid), rechazar_comprobante(uuid, text), marcar_cita(uuid, public.estado_cita),
  reprogramar_cita(uuid, uuid, date, time, int)
to authenticated;
grant execute on all functions in schema public to service_role;
