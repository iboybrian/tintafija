// Tareas programadas: pg_cron la llama con un secreto. Envía los correos en cola y borra archivos viejos.
import { db } from '../_shared/base.ts'

type Correo = {
  id: string; tipo: string; para: string; estudio: string; estudio_whatsapp: string; zona_horaria: string; moneda: string
  cliente: string; tatuador: string; servicio: string; inicio: string; anticipo: number; vence_en: string | null
  motivo: string | null; cita_id: string; token: string
}

const APP = Deno.env.get('APP_URL')!
const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const fecha = (iso: string, zona: string) => new Intl.DateTimeFormat('es-GT', {
  timeZone: zona, weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit',
}).format(new Date(iso)).replace(/([ap])\.\s?m\./, '$1m')

function redactar(c: Correo) {
  const cuando = fecha(c.inicio, c.zona_horaria)
  const plazo = c.vence_en ? fecha(c.vence_en, c.zona_horaria) : ''
  const monto = new Intl.NumberFormat('es-GT', { style: 'currency', currency: c.moneda }).format(c.anticipo)
  const linkCita = `${APP}/cita/${c.token}`
  const detalle = `${c.servicio} con ${c.tatuador}, ${cuando}.`
  const hola = `Hola, ${c.cliente}.`

  const tipos: Record<string, { asunto: string; parrafos: string[]; boton?: [string, string] }> = {
    reserva: {
      asunto: `Sube tu comprobante para confirmar en ${c.estudio}`,
      parrafos: [hola, `Apartamos tu horario. ${detalle}`,
        `Para confirmarlo, envía el anticipo de ${monto} al estudio y sube tu comprobante antes del ${plazo}. Si no, el horario se libera.`,
        'Este link es privado. Guárdalo para ver tu cita y subir el comprobante.'],
      boton: ['Ver cómo pagar y subir comprobante', linkCita],
    },
    comprobante: {
      asunto: `Comprobante por revisar: ${c.cliente}`,
      parrafos: [`${c.cliente} subió su comprobante de ${monto}.`, detalle, 'El horario sigue apartado hasta que decidas.'],
      boton: ['Revisar comprobante', `${APP}/panel/cita/${c.cita_id}`],
    },
    confirmada: { asunto: `Tu cita en ${c.estudio} está confirmada`, parrafos: [hola, 'Tu cita está confirmada.', detalle], boton: ['Ver mi cita', linkCita] },
    rechazado: {
      asunto: `${c.estudio} no aprobó tu comprobante`,
      parrafos: [hola, `El estudio no aprobó tu comprobante. Motivo: ${c.motivo ?? ''}`,
        `Puedes subir otro antes del ${plazo}. Tu horario sigue apartado hasta entonces.`, detalle],
      boton: ['Subir otro comprobante', linkCita],
    },
    cancelada: { asunto: `${c.estudio} canceló tu cita`, parrafos: [hola, 'El estudio canceló tu cita.', detalle] },
    reprogramada: { asunto: `Cambió el horario de tu cita en ${c.estudio}`, parrafos: [hola, 'El estudio cambió tu cita. Este es el nuevo horario:', detalle], boton: ['Ver mi cita', linkCita] },
    recordatorio_48: { asunto: `Recordatorio: tu cita en ${c.estudio}`, parrafos: [hola, 'Se acerca tu cita.', detalle, 'Si no puedes llegar, avísale al estudio cuanto antes.'], boton: ['Ver mi cita', linkCita] },
    recordatorio_3: { asunto: `Tu cita en ${c.estudio} es en unas horas`, parrafos: [hola, 'Tu cita es hoy.', detalle, '¡Te esperan!'], boton: ['Ver mi cita', linkCita] },
  }
  const { asunto, parrafos, boton } = tipos[c.tipo]
  const contacto = c.tipo === 'comprobante' ? [] : [`¿Dudas? Escribe al estudio: https://wa.me/${c.estudio_whatsapp}`]
  return {
    asunto,
    text: [...parrafos, ...(boton ? [`${boton[0]}: ${boton[1]}`] : []), ...contacto].join('\n\n'),
    html: `<div lang="es" style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#0e0e10;max-width:520px">
${parrafos.map((p) => `<p>${escapar(p)}</p>`).join('\n')}
${boton ? `<p><a href="${boton[1]}" style="display:inline-block;background:#d4af37;color:#0e0e10;padding:12px 18px;border-radius:6px;text-decoration:none;font-weight:bold">${boton[0]}</a></p>` : ''}
${contacto.length ? `<p>¿Dudas? <a href="https://wa.me/${c.estudio_whatsapp}" style="color:#6f5408">Escribe al estudio por WhatsApp</a></p>` : ''}
</div>`,
  }
}

async function enviar(c: Correo) {
  const { asunto, html, text } = redactar(c)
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
