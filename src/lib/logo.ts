import { supabase } from './supabase'
import type { Estudio } from './tipos'

const ANCHO = 440
const ALTO = 220
const ruta = (id: string) => `${id}/logo.png`

export const urlLogo = (e: Estudio) => e.logo_en
  && `${supabase.storage.from('logos').getPublicUrl(ruta(e.id)).data.publicUrl}?v=${Date.parse(e.logo_en)}`

/** Lo centra en 440 x 220. Los correos son negros: si el logo es oscuro y sin fondo, le pone uno blanco. */
async function preparar(archivo: File) {
  const imagen = await createImageBitmap(archivo)
  const lienzo = document.createElement('canvas')
  lienzo.width = ANCHO
  lienzo.height = ALTO
  const c = lienzo.getContext('2d', { willReadFrequently: true })!
  const dibujar = (margen: number) => {
    const escala = Math.min((ANCHO - 2 * margen) / imagen.width, (ALTO - 2 * margen) / imagen.height)
    const [w, h] = [Math.max(1, Math.round(imagen.width * escala)), Math.max(1, Math.round(imagen.height * escala))]
    const [x, y] = [Math.round((ANCHO - w) / 2), Math.round((ALTO - h) / 2)]
    c.drawImage(imagen, x, y, w, h)
    return [x, y, w, h] as const
  }
  const { data } = c.getImageData(...dibujar(0))
  let vacios = 0
  let visibles = 0
  let luz = 0
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) { vacios++; continue }
    visibles++
    luz += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
  }
  if (vacios > data.length / 4 * 0.01 && luz / visibles < 110) {
    c.clearRect(0, 0, ANCHO, ALTO)
    const [x, y, w, h] = dibujar(24)
    c.clearRect(0, 0, ANCHO, ALTO)
    c.fillStyle = '#fff'
    c.beginPath()
    c.roundRect(x - 24, y - 24, w + 48, h + 48, 20)
    c.fill()
    dibujar(24)
  }
  return new Promise<Blob | null>((listo) => lienzo.toBlob(listo, 'image/png'))
}

const falla = (message: string) => ({ error: { code: 'P0001', message } })

export async function subirLogo(e: Estudio, archivo: File) {
  const png = await preparar(archivo).catch(() => null)
  if (!png) return falla('No pudimos leer esa imagen. Usa un archivo PNG, JPG o WebP.')
  const { error } = await supabase.storage.from('logos').upload(ruta(e.id), png, { upsert: true, contentType: 'image/png' })
  if (error) return falla('No se pudo subir el logo. Revisa tu conexión e intenta de nuevo.')
  return supabase.from('estudios').update({ logo_en: new Date().toISOString() }).eq('id', e.id)
}

export async function quitarLogo(e: Estudio) {
  // Primero la referencia: así ningún correo nuevo apunta a un archivo borrado.
  const { error } = await supabase.from('estudios').update({ logo_en: null }).eq('id', e.id)
  if (error) return { error }
  const { error: e2 } = await supabase.storage.from('logos').remove([ruta(e.id)])
  return e2 ? falla('El logo ya no sale en los correos, pero no se pudo borrar el archivo.') : { error: null }
}
