export type Estado = 'pendiente' | 'en_revision' | 'confirmada' | 'llego' | 'no_llego' | 'cancelada' | 'vencida'

export type Estudio = {
  id: string
  nombre: string
  slug: string
  whatsapp: string
  zona_horaria: string
  moneda: string
  instrucciones_pago: string
  politica_anticipo: string
  horas_bloqueo: number
  logo_en: string | null
}
export type Tatuador = { id: string; nombre: string; activo: boolean }
export type Servicio = { id: string; nombre: string; duracion_min: number; anticipo: number; activo: boolean }
export type MetodoPago = {
  id: string
  nombre: string
  cuenta: string | null
  titular: string | null
  detalle: string | null
  link: string | null
}
export type Horario = { tatuador_id: string; dia_semana: number; abre: string; cierra: string }
export type DiaLibre = { id: string; tatuador_id: string | null; desde: string; hasta: string; motivo: string | null }

export type Comprobante = {
  id: string
  path: string | null
  estado: 'en_revision' | 'aprobado' | 'rechazado' | 'reemplazado'
  motivo: string | null
  creado_en: string
}
export type Cita = {
  id: string
  tatuador_id: string
  servicio_id: string
  inicio: string
  fin: string
  estado: Estado
  token: string
  cliente_nombre: string
  cliente_whatsapp: string
  cliente_correo: string | null
  zona_cuerpo: string | null
  tamano: string | null
  descripcion: string | null
  fotos: string[]
  anticipo: number
  anticipo_aprobado_en: string | null
  vence_en: string | null
  motivo_rechazo: string | null
}
