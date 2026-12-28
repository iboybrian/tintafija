import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { expect, type Locator, type Page } from '@playwright/test'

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

export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

export const ipAlAzar = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 256)).join('.')}`

/** Llama a la API pública como la llamaría un navegador. Cada llamada usa otra IP para no gastar el límite. */
export async function llamar(ruta: string, datos?: Record<string, string | Blob | Blob[]>, ip = ipAlAzar()) {
  const body = datos && new FormData()
  for (const [k, v] of Object.entries(datos ?? {})) for (const x of [v].flat()) body!.append(k, x)
  const r = await fetch(`${FUNCION}/${ruta}`, { method: datos ? 'POST' : 'GET', body, headers: { 'cf-connecting-ip': ip } })
  return { status: r.status, datos: await r.json() }
}

export const horariosLibres = async (e: Estudio, dias = 5): Promise<string[]> =>
  (await llamar(`horarios?tatuador=${e.tatuador.id}&servicio=${e.servicio.id}&desde=${fecha(dias)}`)).datos

export const datosReserva = (e: Estudio, inicio: string, cambios: Record<string, string | Blob | Blob[]> = {}) => {
  const quien = azar()
  return {
    estudio: e.estudio.slug, tatuador: e.tatuador.id, servicio: e.servicio.id, inicio, nombre: 'Clienta Prueba',
    whatsapp: `4${Math.floor(1e6 + Math.random() * 9e6)}`, correo: `cliente-${quien}@prueba.test`,
    zona: 'Antebrazo', tamano: '10 cm', descripcion: 'Una rosa', mayor: 'si', politica: 'si', turnstile: TURNSTILE, ...cambios,
  }
}

/** Reserva pública lista: devuelve el token del cliente y la fila de la cita. */
export async function reservar(e: Estudio, cambios: Record<string, string | Blob | Blob[]> = {}) {
  const [inicio] = await horariosLibres(e)
  const r = await llamar('reservas', datosReserva(e, inicio, cambios))
  expect(r, JSON.stringify(r.datos)).toMatchObject({ status: 201 })
  const cita = ok(await admin.from('citas').select().eq('token', r.datos.token).single())
  return { token: r.datos.token as string, cita }
}

/** Da a la página su propia IP, para que las pruebas en paralelo no compartan el límite de solicitudes. */
export async function ipPropia(page: Page) {
  const ip = ipAlAzar()
  await page.route(`${FUNCION}/**`, (r) => r.continue({ headers: { ...r.request().headers(), 'cf-connecting-ip': ip } }))
}

/** Desplaza, espera y toca. Sin la pausa, Chromium entrega el clic al iframe de Turnstile que estaba ahí un cuadro antes. */
export async function tocar(boton: Locator) {
  await boton.scrollIntoViewIfNeeded()
  await expect(boton).toBeEnabled({ timeout: 15_000 })
  await boton.page().waitForTimeout(200)
  await boton.click()
}

/** Corre ya la tarea de cada minuto. La prueba de punta a punta sí espera una vez a la tarea programada real. */
export const cadaMinuto = async () => expect((await admin.rpc('cada_minuto')).error).toBeNull()

export const subirComprobante = (token: string, archivo: Blob = new Blob([PNG], { type: 'image/png' })) =>
  llamar(`citas/${token}/comprobante`, { archivo, turnstile: TURNSTILE })
