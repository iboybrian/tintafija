import { expect, test } from '@playwright/test'
import { admin, crearEstudio, crearUsuario, ok, PNG, reservar, subirComprobante, type Estudio } from '../util'

const FUNCION = `${process.env.VITE_SUPABASE_URL}/functions/v1/cuenta`
const foto = () => new Blob([PNG], { type: 'image/png' })
const archivos = async (e: Estudio) => ok(await admin.storage.from('privado').list(e.estudio.id))
const filas = async (e: Estudio, tabla: string) =>
  ok(await admin.from(tabla).select('*').eq(tabla === 'estudios' ? 'id' : 'estudio_id', e.estudio.id))

test('eliminar la cuenta borra todo lo de ese estudio y nada de otro', async () => {
  const [a, b] = await Promise.all([crearEstudio(), crearEstudio()])
  const citas = await Promise.all([a, b].map(async (e) => {
    const { token, cita } = await reservar(e, { foto: foto() })
    expect((await subirComprobante(token)).status).toBe(201)
    return cita
  }))
  expect(await archivos(a)).toHaveLength(2)
  for (const e of [a, b]) expect((await e.cliente.storage.from('logos').upload(`${e.estudio.id}/logo.png`, foto())).error).toBeNull()

  expect((await a.cliente.functions.invoke('cuenta', { method: 'POST' })).error).toBeNull()

  const tablas = ['estudios', 'tatuadores', 'horarios', 'servicios', 'citas', 'comprobantes']
  for (const tabla of tablas) {
    expect(await filas(a, tabla), tabla).toHaveLength(0)
    expect(await filas(b, tabla), tabla).not.toHaveLength(0)
  }
  expect(await archivos(a)).toHaveLength(0)
  expect(await archivos(b)).toHaveLength(2)
  const logo = (e: Estudio) => admin.storage.from('logos').download(`${e.estudio.id}/logo.png`)
  expect((await logo(a)).error).not.toBeNull()
  expect((await logo(b)).error).toBeNull()
  const correos = (cita: { id: string }) => admin.from('correos').select().eq('cita_id', cita.id)
  expect(ok(await correos(citas[0]))).toHaveLength(0)
  expect(ok(await correos(citas[1]))).not.toHaveLength(0)
  // La sesión que quedó abierta ya no sirve.
  expect((await a.cliente.functions.invoke('cuenta', { method: 'POST' })).error).not.toBeNull()
})

test('una cuenta sin estudio también se puede eliminar', async () => {
  const { cliente, id } = await crearUsuario()
  expect((await cliente.functions.invoke('cuenta', { method: 'POST' })).error).toBeNull()
  expect((await admin.auth.admin.getUserById(id)).data.user).toBeNull()
})

test('sin una sesión válida no se elimina nada', async () => {
  const publica = process.env.VITE_SUPABASE_PUBLISHABLE_KEY!
  for (const headers of [{}, { authorization: `Bearer ${publica}` }, { authorization: 'Bearer inventado' }]) {
    expect((await fetch(FUNCION, { method: 'POST', headers: headers as Record<string, string> })).status).toBe(401)
  }
})
