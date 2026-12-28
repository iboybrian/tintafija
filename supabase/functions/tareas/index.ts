// Tareas programadas: pg_cron la llama con un secreto. Envía los correos en cola y borra archivos viejos.
import { db } from '../_shared/base.ts'
import { type Correo, redactar } from './correo.ts'

const APP = Deno.env.get('APP_URL')!
const LOGOS = `${Deno.env.get('SUPABASE_URL')}/storage/v1/object/public/logos`

async function enviar(c: Correo) {
  const { asunto, html, text } = redactar(c, APP, LOGOS)
  const clave = Deno.env.get('RESEND_API_KEY')
  const buzon = Deno.env.get('MAILPIT_URL')
  const r = clave
    ? await fetch('https://api.resend.com/emails', {
      method: 'POST',
      // Con la misma clave, Resend no repite el envío si reintentamos.
      headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json', 'Idempotency-Key': c.id },
      body: JSON.stringify({ from: Deno.env.get('CORREO_REMITENTE'), to: [c.para], subject: asunto, html, text }),
    })
    : buzon
    ? await fetch(`${buzon}/api/v1/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ From: { Email: 'citas@tintafija.test', Name: 'TintaFija' }, To: [{ Email: c.para }], Subject: asunto, HTML: html, Text: text }),
    })
    : null
  if (!r) throw new Error('Falta RESEND_API_KEY')
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`)
}

async function correos() {
  const { data, error } = await db.rpc('tomar_correos', { p_max: 20 })
  if (error) throw error
  let enviados = 0
  for (const c of data as Correo[]) {
    let cambio: Record<string, string | null>
    try {
      await enviar(c)
      cambio = { enviado_en: new Date().toISOString(), error: null }
      enviados++
    } catch (e) {
      console.error('correo', c.id, e)
      cambio = { error: String(e) }
    }
    const { error } = await db.from('correos').update(cambio).eq('id', c.id)
    if (error) console.error('correo', c.id, error)
  }
  return { enviados, fallidos: data.length - enviados }
}

async function archivos() {
  let borrados = 0
  // Hasta 1000 por día, en lotes de 100.
  for (let i = 0; i < 10; i++) {
    const { data, error } = await db.rpc('archivos_viejos')
    if (error) throw error
    const paths = (data as { path: string }[]).map((f) => f.path)
    if (!paths.length) break
    const { error: e1 } = await db.storage.from('privado').remove(paths)
    if (e1) throw e1
    const { error: e2 } = await db.rpc('olvidar_archivos', { p_paths: paths })
    if (e2) throw e2
    borrados += paths.length
  }
  return { borrados }
}

Deno.serve(async (req) => {
  const secreto = Deno.env.get('TAREAS_SECRET')
  if (!secreto || req.headers.get('x-tareas-secret') !== secreto) return new Response('No autorizado', { status: 401 })
  try {
    const { tarea } = await req.json()
    if (tarea === 'correos') return Response.json(await correos())
    if (tarea === 'archivos') return Response.json(await archivos())
    return new Response('Tarea desconocida', { status: 400 })
  } catch (e) {
    console.error(e)
    return new Response('Error', { status: 500 })
  }
})
