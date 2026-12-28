import { expect, test } from '@playwright/test'
import { admin, anonimo, citaManual, crearEstudio, datosReserva, fecha, horariosLibres, ipAlAzar, llamar, ok, PNG, reservar } from '../util'

const local = (iso: string) => new Date(Date.parse(iso) - 6 * 36e5).toISOString()
const delDia = (libres: string[], dias: number) => libres.map(local).filter((i) => i.startsWith(fecha(dias))).map((i) => i.slice(11, 16))

test('los horarios respetan jornada, duración, citas y días libres', async () => {
  const e = await crearEstudio()
  ok(await citaManual(e, { p_fecha: fecha(5), p_hora: '12:00' }))
  ok(await e.cliente.from('dias_libres').insert({ estudio_id: e.estudio.id, desde: fecha(6), hasta: fecha(7) }).select())
  const libres = await horariosLibres(e)
  const dia5 = delDia(libres, 5)
  expect(dia5[0]).toBe('08:00')
  expect(dia5).toContain('10:00') // termina justo cuando empieza la otra
  expect(dia5).not.toContain('10:30')
  expect(dia5).not.toContain('13:30')
  expect(dia5).toContain('14:00')
  expect(dia5.at(-1)).toBe('18:00') // 2 horas antes de cerrar
  expect(delDia(libres, 6)).toEqual([])
  expect(delDia(libres, 7)).toEqual([])
  expect(delDia(libres, 8)[0]).toBe('08:00')
  // Hoy nunca ofrece algo a menos de 3 horas, ni más allá de 60 días.
  for (const i of await horariosLibres(e, 0)) expect(Date.parse(i) - Date.now()).toBeGreaterThan(3 * 36e5 - 60_000)
  expect(await horariosLibres(e, 62)).toEqual([])
})

test('reserva pública: queda pendiente, bloquea el horario y muestra cómo pagar', async () => {
  const e = await crearEstudio()
  await e.cliente.from('estudios').update({ instrucciones_pago: 'Banco X 123' }).eq('id', e.estudio.id)
  ok(await e.cliente.from('metodos_pago').insert({ estudio_id: e.estudio.id, nombre: 'Banco Y', cuenta: '456', titular: 'Ana' }).select())
  for (const malo of [{ nombre: 'Vacío' }, { nombre: 'Link', link: 'javascript:alert(1)' }]) {
    expect((await e.cliente.from('metodos_pago').insert({ estudio_id: e.estudio.id, ...malo })).error?.code).toBe('23514')
  }
  const png = new Blob([PNG], { type: 'image/png' })
  const { token, cita } = await reservar(e, { foto: [png, png, png, png] })
  expect(cita).toMatchObject({ estado: 'pendiente', origen: 'publica', mayor_edad: true, anticipo: 200 })
  expect(cita.politica_aceptada).toBe(e.estudio.politica_anticipo)
  expect(new Set(cita.fotos).size).toBe(4)
  for (const f of cita.fotos) {
    expect(f).toMatch(new RegExp(`^${e.estudio.id}/.+\\.png$`))
    expect((await e.cliente.storage.from('privado').download(f)).error).toBeNull()
    expect((await anonimo().storage.from('privado').download(f)).error).not.toBeNull()
  }
  expect((await horariosLibres(e)).map(Date.parse)).not.toContain(Date.parse(cita.inicio))

  const vista = (await llamar(`citas/${token}`)).datos
  expect(vista.estudios.instrucciones_pago).toBe('Banco X 123')
  expect(vista.estudios.metodos_pago).toEqual([expect.objectContaining({ nombre: 'Banco Y', cuenta: '456', titular: 'Ana' })])
  expect(JSON.stringify(vista)).not.toContain(cita.cliente_correo)
})

test('dos personas reservan el mismo horario a la vez: solo entra una', async () => {
  const e = await crearEstudio()
  const [inicio] = await horariosLibres(e)
  const r = await Promise.all([1, 2, 3, 4].map(() => llamar('reservas', datosReserva(e, inicio))))
  expect(r.map((x) => x.status).filter((s) => s === 201)).toHaveLength(1)
  expect(r.filter((x) => x.status !== 201).every((x) => x.datos.error.includes('ya no está disponible'))).toBe(true)
})

test('rechaza menores, política sin aceptar, horarios inventados y otro estudio', async () => {
  const [e, otro] = await Promise.all([crearEstudio(), crearEstudio()])
  const [inicio] = await horariosLibres(e)
  for (const [cambios, mensaje] of [
    [{ mayor: '' }, 'mayor de 18'], [{ politica: '' }, 'política'], [{ inicio: `${fecha(5)}T09:10:00Z` }, 'ya no está disponible'],
    [{ tatuador: otro.tatuador.id }, 'ya no está disponible'], [{ servicio: otro.servicio.id }, 'ya no está disponible'],
    [{ correo: 'no-es-correo' }, 'Revisa'], [{ whatsapp: '12' }, 'Revisa'], [{ turnstile: '' }, 'persona'],
    [{ estudio: 'no-existe-jamas' }, 'No encontramos'],
  ] as const) {
    const r = await llamar('reservas', datosReserva(e, inicio, cambios))
    expect(r.status, mensaje).toBeGreaterThanOrEqual(400)
    expect(r.status, mensaje).toBeLessThan(500)
    expect(r.datos.error).toContain(mensaje)
  }
  expect(ok(await admin.from('citas').select().eq('estudio_id', e.estudio.id))).toHaveLength(0)
})

test('valida el contenido y el tamaño real de la foto', async () => {
  const e = await crearEstudio()
  const [inicio] = await horariosLibres(e)
  const falsa = new Blob(['<svg onload=alert(1)>'], { type: 'image/png' })
  expect((await llamar('reservas', datosReserva(e, inicio, { foto: falsa }))).status).toBe(415)
  const pdf = new Blob(['%PDF-1.7 x'], { type: 'image/png' })
  expect((await llamar('reservas', datosReserva(e, inicio, { foto: pdf }))).status).toBe(415)
  const buena = new Blob([PNG], { type: 'image/png' })
  expect((await llamar('reservas', datosReserva(e, inicio, { foto: Array(5).fill(buena) }))).status).toBe(400)
  // Si una foto falla, no quedan guardadas las anteriores.
  expect((await llamar('reservas', datosReserva(e, inicio, { foto: [buena, falsa] }))).status).toBe(415)
  expect(ok(await admin.storage.from('privado').list(e.estudio.id))).toHaveLength(0)
  const enorme = new Blob([PNG, new Uint8Array(8 * 1024 * 1024)], { type: 'image/png' })
  expect((await llamar('reservas', datosReserva(e, inicio, { foto: enorme }))).status).toBe(413)
})

test('limita reservas por IP y pendientes por persona', async () => {
  const e = await crearEstudio()
  const libres = (await horariosLibres(e)).filter((_, i) => i % 4 === 0)
  const misma = { correo: 'acaparador@prueba.test' }
  expect((await llamar('reservas', datosReserva(e, libres[0], misma))).status).toBe(201)
  expect((await llamar('reservas', datosReserva(e, libres[1], misma))).status).toBe(201)
  expect((await llamar('reservas', datosReserva(e, libres[2], misma))).datos.error).toContain('2 reservas pendientes')

  const ip = ipAlAzar()
  for (let i = 0; i < 10; i++) expect((await llamar('reservas', { estudio: 'x' }, ip)).status).toBe(400)
  expect((await llamar('reservas', { estudio: 'x' }, ip)).status).toBe(429)
})
