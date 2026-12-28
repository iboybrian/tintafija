// API pública: lo único que un cliente sin cuenta puede tocar.
import { db } from '../_shared/base.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}
const MAX_BYTES = 8 * 1024 * 1024
const MAX_FOTOS = 4 // igual que en la tabla citas y en Reservar.tsx
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

class Falla extends Error {
  constructor(public status: number, mensaje: string) { super(mensaje) }
}
const json = (datos: unknown, status = 200) =>
  Response.json(datos, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } })

/** Los errores P0001 los escribimos nosotros en SQL; los demás no se le muestran al cliente. */
function revisar(error: { code?: string; message: string } | null) {
  if (!error) return
  if (error.code === 'P0001') throw new Falla(400, error.message)
  if (error.code === '23P01') throw new Falla(409, 'Ese horario ya no está disponible. Elige otro.')
  if (error.code === '23514') throw new Falla(400, 'Revisa tu nombre, WhatsApp y correo.')
  throw new Error(`${error.code} ${error.message}`)
}

// Cloudflare, delante de Supabase, pone cf-connecting-ip. El último x-forwarded-for es el del proxy más cercano.
const ipDe = (req: Request) =>
  req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? 'desconocida'

async function limitar(clave: string, max: number, segundos: number) {
  const { data, error } = await db.rpc('consumir_limite', { p_clave: clave, p_max: max, p_segundos: segundos })
  revisar(error)
  if (!data) throw new Falla(429, 'Hay demasiadas solicitudes. Espera unos minutos e intenta de nuevo.')
}

async function verificarPersona(token: unknown, ip: string) {
  if (typeof token !== 'string' || !token) throw new Falla(400, 'Falta la verificación de que eres una persona.')
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: Deno.env.get('TURNSTILE_SECRET_KEY'), response: token, remoteip: ip }),
  })
  if (!(await r.json()).success) throw new Falla(403, 'No pudimos verificar que eres una persona. Intenta de nuevo.')
}

/** Mira los primeros bytes: el nombre y el tipo que declara el navegador se pueden falsificar. */
function tipoReal(b: Uint8Array) {
  const texto = (desde: number, hasta: number) => String.fromCharCode(...b.subarray(desde, hasta))
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' }
  if (b[0] === 0x89 && texto(1, 8) === 'PNG\r\n\x1a\n') return { mime: 'image/png', ext: 'png' }
  if (texto(0, 4) === 'RIFF' && texto(8, 12) === 'WEBP') return { mime: 'image/webp', ext: 'webp' }
  if (texto(0, 5) === '%PDF-') return { mime: 'application/pdf', ext: 'pdf' }
}

async function guardarArchivo(archivo: File, estudio: string, { pdf }: { pdf: boolean }) {
  if (archivo.size > MAX_BYTES) throw new Falla(413, 'El archivo pesa más de 8 MB.')
  const bytes = new Uint8Array(await archivo.arrayBuffer())
  const tipo = tipoReal(bytes)
  if (!tipo || (tipo.ext === 'pdf' && !pdf)) {
    throw new Falla(415, `Sube una imagen JPG, PNG o WebP${pdf ? ', o un PDF' : ''}.`)
  }
  const path = `${estudio}/${crypto.randomUUID()}.${tipo.ext}`
  const { error } = await db.storage.from('privado').upload(path, bytes, { contentType: tipo.mime })
  if (error) throw error
  return path
}

async function formulario(req: Request, archivos = 1) {
  if (Number(req.headers.get('content-length')) > archivos * MAX_BYTES + 100_000) throw new Falla(413, 'Cada archivo puede pesar hasta 8 MB.')
  try {
    return await req.formData()
  } catch {
    throw new Falla(400, 'No se pudo leer el formulario.')
  }
}

async function estudio(slug: string) {
  const { data, error } = await db.from('estudios')
    .select('nombre, slug, zona_horaria, moneda, politica_anticipo, horas_bloqueo, es_demo, tatuadores(id, nombre), servicios(id, nombre, duracion_min, anticipo)')
    .eq('slug', slug).eq('tatuadores.activo', true).eq('servicios.activo', true)
    .order('creado_en', { referencedTable: 'tatuadores' }).order('creado_en', { referencedTable: 'servicios' }).maybeSingle()
  revisar(error)
  if (!data) throw new Falla(404, 'No encontramos este estudio. Revisa el link.')
  return data
}

async function horarios(q: URLSearchParams) {
  const [tatuador, servicio, desde] = ['tatuador', 'servicio', 'desde'].map((c) => q.get(c) ?? '')
  if (!UUID.test(tatuador) || !UUID.test(servicio) || !/^\d{4}-\d\d-\d\d$/.test(desde) || isNaN(Date.parse(desde))) {
    throw new Falla(400, 'Faltan datos para buscar horarios.')
  }
  // 20 días caben siempre en el máximo de 1000 filas de la API (48 por día).
  const { data, error } = await db.rpc('horarios_libres', { p_tatuador: tatuador, p_servicio: servicio, p_desde: desde, p_dias: 20 })
  revisar(error)
  return data.map((h: { inicio: string }) => h.inicio)
}

async function reservar(req: Request, ip: string) {
  await limitar(`reservar:${ip}`, 10, 3600)
  const d = await formulario(req, MAX_FOTOS)
  const campo = (c: string) => { const v = d.get(c); return typeof v === 'string' ? v : '' }
  if (![campo('tatuador'), campo('servicio')].every((v) => UUID.test(v)) || isNaN(Date.parse(campo('inicio')))) {
    throw new Falla(400, 'Elige tatuador, servicio y horario.')
  }
  if (!campo('correo').trim()) throw new Falla(400, 'Escribe tu correo.')
  const fotos = d.getAll('foto').filter((f): f is File => f instanceof File && f.size > 0)
  if (fotos.length > MAX_FOTOS) throw new Falla(400, `Sube hasta ${MAX_FOTOS} fotos.`)
  await verificarPersona(d.get('turnstile'), ip)

  const { data: e, error: e1 } = await db.from('estudios').select('id, es_demo').eq('slug', campo('estudio')).maybeSingle()
  revisar(e1)
  if (!e) throw new Falla(404, 'No encontramos este estudio. Revisa el link.')
  if (e.es_demo) throw new Falla(403, 'Este es un estudio de ejemplo y no recibe reservas.')

  const paths: string[] = []
  try {
    for (const f of fotos) paths.push(await guardarArchivo(f, e.id, { pdf: false }))
    const { data: token, error } = await db.rpc('reservar', {
      p_estudio: e.id, p_tatuador: campo('tatuador'), p_servicio: campo('servicio'), p_inicio: campo('inicio'),
      p_nombre: campo('nombre'), p_whatsapp: campo('whatsapp'), p_correo: campo('correo'),
      p_zona: campo('zona'), p_tamano: campo('tamano'), p_descripcion: campo('descripcion'), p_fotos: paths,
      p_mayor_edad: campo('mayor') === 'si', p_acepta_politica: campo('politica') === 'si',
    })
    revisar(error)
    return { token }
  } catch (err) {
    if (paths.length) await db.storage.from('privado').remove(paths)
    throw err
  }
}

async function subirComprobante(req: Request, token: string, ip: string) {
  await limitar(`comprobante:${ip}`, 20, 3600)
  const d = await formulario(req)
  const archivo = d.get('archivo')
  if (!(archivo instanceof File) || !archivo.size) throw new Falla(400, 'Elige la foto o el PDF de tu comprobante.')
  await verificarPersona(d.get('turnstile'), ip)
  const { data: c, error: e1 } = await db.from('citas').select('estudio_id').eq('token', token).maybeSingle()
  revisar(e1)
  if (!c) throw new Falla(404, 'No encontramos esta cita. Revisa el link que te llegó por correo.')
  const path = await guardarArchivo(archivo, c.estudio_id, { pdf: true })
  const { error } = await db.rpc('registrar_comprobante', { p_token: token, p_path: path })
  if (error) await db.storage.from('privado').remove([path])
  revisar(error)
  return { ok: true }
}

async function cita(token: string) {
  const { data, error } = await db.from('citas')
    .select(`estado, inicio, fin, vence_en, motivo_rechazo, anticipo, cliente_nombre, tatuadores(nombre), servicios(nombre),
      estudios(nombre, slug, whatsapp, zona_horaria, moneda, instrucciones_pago,
        metodos_pago(id, nombre, cuenta, titular, detalle, link))`)
    .eq('token', token).order('creado_en', { referencedTable: 'estudios.metodos_pago' }).maybeSingle()
  revisar(error)
  if (!data) throw new Falla(404, 'No encontramos esta cita. Revisa el link que te llegó por correo.')
  return data
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  try {
    const url = new URL(req.url)
    const [ruta, id, accion] = url.pathname.replace(/^.*?\/publico\/?/, '').split('/')
    const ip = ipDe(req)
    const pide = `${req.method} ${ruta}`

    if (pide === 'POST reservas') return json(await reservar(req, ip), 201)
    await limitar(`leer:${ip}`, 120, 60)
    if (pide === 'GET estudios' && id) return json(await estudio(id))
    if (pide === 'GET horarios') return json(await horarios(url.searchParams))
    if (ruta === 'citas' && !UUID.test(id ?? '')) throw new Falla(404, 'No encontramos esta cita. Revisa el link que te llegó por correo.')
    if (pide === 'POST citas' && accion === 'comprobante') return json(await subirComprobante(req, id, ip), 201)
    if (pide === 'GET citas') return json(await cita(id))
    throw new Falla(404, 'No existe.')
  } catch (e) {
    if (e instanceof Falla) return json({ error: e.message }, e.status)
    console.error(e)
    return json({ error: 'Algo falló de nuestro lado. Intenta de nuevo en unos minutos.' }, 500)
  }
})
