import type { Estado, Estudio, MetodoPago, Servicio, Tatuador } from './tipos'

const BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/publico`

export type EstudioPublico = Pick<Estudio, 'nombre' | 'slug' | 'zona_horaria' | 'moneda' | 'politica_anticipo' | 'horas_bloqueo'> & {
  es_demo: boolean
  tatuadores: Pick<Tatuador, 'id' | 'nombre'>[]
  servicios: Omit<Servicio, 'activo'>[]
}
export type CitaPublica = {
  estado: Estado
  inicio: string
  vence_en: string | null
  motivo_rechazo: string | null
  anticipo: number
  cliente_nombre: string
  tatuadores: { nombre: string }
  servicios: { nombre: string }
  estudios: Pick<Estudio, 'nombre' | 'slug' | 'whatsapp' | 'zona_horaria' | 'moneda' | 'instrucciones_pago'> & {
    metodos_pago: MetodoPago[]
  }
}

/** Lanza un Error con un mensaje listo para mostrar. */
export async function pedir<T>(ruta: string, body?: FormData): Promise<T> {
  const r = await fetch(`${BASE}/${ruta}`, body && { method: 'POST', body }).catch(() => null)
  const datos = await r?.json().catch(() => null)
  if (!r?.ok) throw new Error(datos?.error ?? 'No hay conexión. Revisa tu internet e intenta de nuevo.')
  return datos
}

/** Achica la foto en el celular: sube más rápido, ocupa menos y pierde los datos de ubicación. */
export async function achicar(archivo: File): Promise<Blob> {
  if (!archivo.type.startsWith('image/')) return archivo
  try {
    const img = await createImageBitmap(archivo)
    const escala = Math.min(1, 1800 / Math.max(img.width, img.height))
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.round(img.width * escala)
    lienzo.height = Math.round(img.height * escala)
    const ctx = lienzo.getContext('2d')!
    ctx.fillStyle = '#fff' // un PNG transparente quedaría negro en JPG
    ctx.fillRect(0, 0, lienzo.width, lienzo.height)
    ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height)
    return await new Promise((listo) => lienzo.toBlob((b) => listo(b ?? archivo), 'image/jpeg', 0.85))
  } catch {
    return archivo // el servidor decide si el formato sirve
  }
}
