import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { expect, type Page } from '@playwright/test'

const url = process.env.VITE_SUPABASE_URL!
const publica = process.env.VITE_SUPABASE_PUBLISHABLE_KEY!
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error('Las pruebas solo corren contra Supabase local.')

const opciones = { auth: { persistSession: false } }
export const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, opciones)
export const anonimo = () => createClient(url, publica, opciones)
export const FUNCION = `${url}/functions/v1/publico`
export const CLAVE = 'clave-de-prueba-123'
export const TURNSTILE = 'XXXX.DUMMY.TOKEN.XXXX'
export const azar = () => Math.random().toString(36).slice(2, 10)

/** Lanza si Supabase devolvió error; si no, devuelve los datos. */
export function ok<R extends { data: unknown; error: { message: string } | null }>(r: R) {
  if (r.error) throw new Error(r.error.message)
  return r.data as NonNullable<Extract<R, { error: null }>['data']>
}

export async function crearUsuario() {
  const correo = `dueno-${azar()}@prueba.test`
  const { user } = ok(await admin.auth.admin.createUser({ email: correo, password: CLAVE, email_confirm: true }))
  const cliente = anonimo()
  ok(await cliente.auth.signInWithPassword({ email: correo, password: CLAVE, options: { captchaToken: TURNSTILE } }))
  return { cliente, correo, id: user.id }
}

export type Estudio = Awaited<ReturnType<typeof crearEstudio>>

/** Estudio listo para reservar: un tatuador que trabaja todos los días de 8 a 20 y un servicio de 2 horas. */
export async function crearEstudio() {
  const { cliente, correo } = await crearUsuario()
  const slug = `estudio-${azar()}`
  const estudio = ok(await cliente.from('estudios')
    .insert({ nombre: `Estudio ${slug}`, slug, whatsapp: '5555 1234' }).select().single())
  const tatuador = ok(await cliente.from('tatuadores')
    .insert({ estudio_id: estudio.id, nombre: 'Ana Prueba' }).select().single())
  const servicio = ok(await cliente.from('servicios')
    .insert({ estudio_id: estudio.id, nombre: 'Mediano', duracion_min: 120, anticipo: 200 }).select().single())
  const { error } = await cliente.from('horarios').insert([0, 1, 2, 3, 4, 5, 6].map((dia_semana) => (
    { estudio_id: estudio.id, tatuador_id: tatuador.id, dia_semana, abre: '08:00', cierra: '20:00' })))
  expect(error).toBeNull()
  return { cliente, correo, estudio, tatuador, servicio }
}

/** Fecha local (Guatemala, UTC-6 todo el año) dentro de n días. */
export const fecha = (dias: number) => new Date(Date.now() + dias * 864e5 - 6 * 36e5).toISOString().slice(0, 10)

export async function citaManual(e: Estudio, cambios: Record<string, unknown> = {}, cliente: SupabaseClient = e.cliente) {
  return cliente.rpc('crear_cita_manual', {
    p_tatuador: e.tatuador.id, p_servicio: e.servicio.id, p_fecha: fecha(5), p_hora: '10:00', p_duracion: 120,
    p_nombre: 'Cliente Prueba', p_whatsapp: '5555 0000', p_correo: '', p_descripcion: '', p_pedir_anticipo: false,
    ...cambios,
  })
}

const MAILPIT = 'http://127.0.0.1:54324/api/v1'

/** Espera un correo en el buzón local y devuelve su contenido. Los de la app salen cada minuto. */
export async function esperarCorreo(para: string, asunto: string, espera = 90_000): Promise<{ HTML: string; Text: string }> {
  let id = ''
  await expect(async () => {
    const r = await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${para}" subject:"${asunto}"`)}`)
    id = (await r.json()).messages[0]?.ID
    expect(id, `correo "${asunto}" para ${para}`).toBeTruthy()
  }).toPass({ timeout: espera, intervals: [500, 1000, 2000] })
  return (await fetch(`${MAILPIT}/message/${id}`)).json()
}

export const enlaceDe = (html: string) => html.match(/href="([^"]+)"/)![1].replaceAll('&amp;', '&')

/** Ningún elemento debe obligar a desplazarse de lado en un celular. */
export async function sinDesborde(page: Page) {
  const ancho = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(ancho[0], `ancho de ${page.url()}`).toBeLessThanOrEqual(ancho[1])
}

export async function entrar(page: Page, correo: string) {
  await page.goto('/entrar')
  await page.getByLabel('Correo').fill(correo)
  await page.getByLabel('Contraseña').fill(CLAVE)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('link', { name: 'Agenda' })).toBeVisible()
}
