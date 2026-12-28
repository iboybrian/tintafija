import { expect, test } from '@playwright/test'
import { admin, cadaMinuto, citaManual, crearEstudio, enlaceDe, esperarCorreo, horariosLibres, ok, reservar, subirComprobante, PNG } from '../util'

const TAREAS = `${process.env.VITE_SUPABASE_URL}/functions/v1/tareas`
const enHoras = (h: number) => new Date(Date.now() + h * 36e5).toISOString()
const leer = async (id: string) => ok(await admin.from('citas').select('*, comprobantes(*)').eq('id', id)
  .order('creado_en', { referencedTable: 'comprobantes' }).single())
const correos = async (id: string) => ok(await admin.from('correos').select('tipo').eq('cita_id', id).order('creado_en')).map((c) => c.tipo)

test('sin comprobante el horario se libera; en revisión no', async () => {
  const e = await crearEstudio()
  const a = await reservar(e)
  const b = await reservar(e)
  expect((await subirComprobante(b.token)).status).toBe(201)
  await admin.from('citas').update({ vence_en: enHoras(-1) }).in('id', [a.cita.id, b.cita.id])
  await cadaMinuto()
  expect((await leer(a.cita.id)).estado).toBe('vencida')
  expect((await leer(b.cita.id)).estado).toBe('en_revision')
  const libres = (await horariosLibres(e)).map(Date.parse)
  expect(libres).toContain(Date.parse(a.cita.inicio))
  expect(libres).not.toContain(Date.parse(b.cita.inicio))

  const tarde = await subirComprobante(a.token)
  expect(tarde.status).toBe(400)
  expect(tarde.datos.error).toContain('venció')
  // El archivo rechazado no se queda ocupando espacio.
  expect(ok(await admin.storage.from('privado').list(e.estudio.id))).toHaveLength(1)
})

test('subir, reemplazar, rechazar y corregir el comprobante', async () => {
  const e = await crearEstudio()
  const { token, cita } = await reservar(e)
  expect((await subirComprobante(token, new Blob(['hola'], { type: 'image/png' }))).status).toBe(415)
  expect((await subirComprobante(token)).status).toBe(201)
  expect((await subirComprobante(token, new Blob(['%PDF-1.7 prueba'], { type: 'application/pdf' }))).status).toBe(201)
  let c = await leer(cita.id)
  expect(c.comprobantes.map((x: { estado: string }) => x.estado)).toEqual(['reemplazado', 'en_revision'])
  expect((await e.cliente.storage.from('privado').download(c.comprobantes[1].path)).error).toBeNull()

  expect((await e.cliente.rpc('rechazar_comprobante', { p_cita: cita.id, p_motivo: 'El monto no coincide <b>' })).error).toBeNull()
  c = await leer(cita.id)
  expect(c.estado).toBe('pendiente')
  expect(Date.parse(c.vence_en)).toBeGreaterThan(Date.now() + 23 * 36e5)

  expect((await subirComprobante(token)).status).toBe(201)
  expect((await e.cliente.rpc('aprobar_anticipo', { p_cita: cita.id })).error).toBeNull()
  expect((await subirComprobante(token)).status).toBe(400)
  // Subir dos seguidos solo le avisa una vez al dueño.
  expect(await correos(cita.id)).toEqual(['reserva', 'comprobante', 'rechazado', 'comprobante', 'confirmada'])

  await cadaMinuto()
  const rechazo = await esperarCorreo(cita.cliente_correo, 'no aprobó tu comprobante')
  expect(rechazo.HTML).toContain('El monto no coincide &#60;b&#62;')
  expect(enlaceDe(rechazo.HTML)).toBe(`http://127.0.0.1:5173/cita/${token}`)
})

test('recordatorios: 48 y 3 horas antes, una sola vez y solo si ya estaba confirmada', async () => {
  const e = await crearEstudio()
  const crear = async (hora: string, inicioEn: number, confirmadaHace: number) => {
    const id = ok(await citaManual(e, { p_hora: hora, p_correo: 'recordar@prueba.test' }))
    await admin.from('citas').update({ inicio: enHoras(inicioEn), fin: enHoras(inicioEn + 0.5) }).eq('id', id)
    await admin.from('citas').update({ confirmada_en: enHoras(-confirmadaHace) }).eq('id', id)
    return id
  }
  const [en47, en2, reciente, lejana] = [
    await crear('08:00', 47, 72), await crear('10:00', 2, 72), await crear('12:00', 40, 1), await crear('14:00', 60, 72)]
  for (let i = 0; i < 2; i++) expect((await admin.rpc('encolar_recordatorios')).error).toBeNull()
  const recordatorios = async (id: string) => (await correos(id)).filter((t: string) => t.startsWith('recordatorio'))
  expect(await recordatorios(en47)).toEqual(['recordatorio_48'])
  expect(await recordatorios(en2)).toEqual(['recordatorio_3'])
  expect(await recordatorios(reciente)).toEqual([])
  expect(await recordatorios(lejana)).toEqual([])
})

test('un correo que falla se reintenta con espera y no se duplica', async () => {
  const e = await crearEstudio()
  const { cita } = await reservar(e)
  const listo = async () => ok(await admin.rpc('correos_listos') as { data: string[]; error: null }).includes(fila.id)
  const fila = ok(await admin.from('correos').select().eq('cita_id', cita.id).single())
  const poner = (intentos: number, haceMin: number) => admin.from('correos')
    .update({ enviado_en: null, intentos, tomado_en: enHoras(-haceMin / 60) }).eq('id', fila.id)
  await poner(2, 7)
  expect(await listo()).toBe(false) // el segundo reintento espera 8 minutos
  await poner(9, 6000)
  expect(await listo()).toBe(false) // se rinde después de 9 intentos
  await poner(2, 9)
  const veces = await Promise.all([admin.rpc('tomar_correos', { p_max: 50 }), admin.rpc('tomar_correos', { p_max: 50 })])
  const tomados: string[] = veces.flatMap((v) => v.data).map((c) => c.id)
  // Devuelve los correos de otras pruebas que corren a la vez: aquí se apartaron pero no se enviaron.
  await admin.from('correos').update({ tomado_en: null, intentos: 0 }).in('id', tomados.filter((id) => id !== fila.id))
  expect(tomados.filter((id) => id === fila.id).length).toBeLessThanOrEqual(1)
})

test('las tareas exigen el secreto y borran archivos de hace más de 90 días', async () => {
  const e = await crearEstudio()
  const foto = new Blob([PNG], { type: 'image/png' })
  const { token, cita } = await reservar(e, { foto: [foto, foto] })
  await subirComprobante(token)
  const { path } = (await leer(cita.id)).comprobantes[0]
  const pedir = (secreto: string) => fetch(TAREAS, {
    method: 'POST', headers: { 'x-tareas-secret': secreto }, body: JSON.stringify({ tarea: 'archivos' }) })
  expect((await pedir('otro')).status).toBe(401)

  expect((await pedir('solo-para-desarrollo-local')).status).toBe(200)
  expect((await admin.storage.from('privado').download(path)).error).toBeNull() // reciente: se queda
  await admin.from('citas').update({ inicio: enHoras(-91 * 24), fin: enHoras(-91 * 24 + 1) }).eq('id', cita.id)
  expect((await pedir('solo-para-desarrollo-local')).status).toBe(200)
  expect((await admin.storage.from('privado').download(path)).error).not.toBeNull()
  expect((await leer(cita.id)).comprobantes[0].path).toBeNull()
  expect((await leer(cita.id)).fotos).toEqual([])
  for (const f of cita.fotos) expect((await admin.storage.from('privado').download(f)).error).not.toBeNull()

  // Un lote puede traer solo algunas fotos de una cita: las otras no se olvidan.
  await admin.from('citas').update({ fotos: ['a', 'b'] }).eq('id', cita.id)
  await admin.rpc('olvidar_archivos', { p_paths: ['a'] })
  expect((await leer(cita.id)).fotos).toEqual(['b'])
})

test('cancelar y mover avisan al cliente, y quitan recordatorios pendientes', async () => {
  const e = await crearEstudio()
  const { cita } = await reservar(e)
  await e.cliente.rpc('aprobar_anticipo', { p_cita: cita.id })
  await admin.from('correos').insert({ cita_id: cita.id, tipo: 'recordatorio_48', clave: `prueba:${cita.id}`, intentos: 9 })
  const nuevo = new Date(Date.parse(cita.inicio) - 6 * 36e5).toISOString()
  expect((await e.cliente.rpc('reprogramar_cita', { p_cita: cita.id, p_tatuador: e.tatuador.id,
    p_fecha: nuevo.slice(0, 10), p_hora: '16:00', p_duracion: 60 })).error).toBeNull()
  expect((await e.cliente.rpc('marcar_cita', { p_cita: cita.id, p_estado: 'cancelada' })).error).toBeNull()
  expect(await correos(cita.id)).toEqual(['reserva', 'confirmada', 'reprogramada', 'cancelada'])
})
