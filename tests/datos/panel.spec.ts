import { expect, test } from '@playwright/test'
import { admin, citaManual, crearEstudio, fecha, ok, type Estudio } from '../util'

const leer = async (e: Estudio, id: string) => ok(await e.cliente.from('citas').select().eq('id', id).single())

test('cita manual: usa la zona del estudio, y pedir anticipo la deja pendiente', async () => {
  const e = await crearEstudio()
  const confirmada = await leer(e, ok(await citaManual(e)))
  expect(confirmada).toMatchObject({ estado: 'confirmada', cliente_whatsapp: '50255550000', anticipo: 0 })
  expect(new Date(confirmada.inicio).toISOString()).toBe(`${fecha(5)}T16:00:00.000Z`)

  expect((await citaManual(e, { p_hora: '11:00' })).error?.code).toBe('23P01')

  const pendiente = await leer(e, ok(await citaManual(e, { p_hora: '12:00', p_pedir_anticipo: true })))
  expect(pendiente).toMatchObject({ estado: 'pendiente', anticipo: 200 })
  const horas = (Date.parse(pendiente.vence_en) - Date.now()) / 36e5
  expect(horas).toBeGreaterThan(23.9)
  expect(horas).toBeLessThanOrEqual(24.01)
})

test('aprobar, rechazar con motivo y volver a pendiente con nuevo plazo', async () => {
  const e = await crearEstudio()
  const id = ok(await citaManual(e, { p_pedir_anticipo: true }))
  expect((await e.cliente.rpc('rechazar_comprobante', { p_cita: id, p_motivo: 'x' })).error).not.toBeNull()

  await admin.from('citas').update({ estado: 'en_revision', vence_en: null }).eq('id', id)
  expect((await e.cliente.rpc('rechazar_comprobante', { p_cita: id, p_motivo: '  ' })).error).not.toBeNull()
  expect((await e.cliente.rpc('rechazar_comprobante', { p_cita: id, p_motivo: 'No se lee' })).error).toBeNull()
  const rechazada = await leer(e, id)
  expect(rechazada).toMatchObject({ estado: 'pendiente', motivo_rechazo: 'No se lee' })
  expect(Date.parse(rechazada.vence_en)).toBeGreaterThan(Date.now())

  expect((await e.cliente.rpc('aprobar_anticipo', { p_cita: id })).error).toBeNull()
  expect(await leer(e, id)).toMatchObject({ estado: 'confirmada', motivo_rechazo: null, vence_en: null })
  expect((await e.cliente.rpc('aprobar_anticipo', { p_cita: id })).error).not.toBeNull()
})

test('marcar asistencia respeta la hora y permite corregir', async () => {
  const e = await crearEstudio()
  const id = ok(await citaManual(e))
  const marcar = (p_estado: string) => e.cliente.rpc('marcar_cita', { p_cita: id, p_estado })
  expect((await marcar('no_llego')).error).not.toBeNull() // aún no empieza
  expect((await marcar('confirmada')).error).not.toBeNull()
  await admin.from('citas').update({ inicio: '2026-01-05T16:00:00Z', fin: '2026-01-05T18:00:00Z' }).eq('id', id)
  expect((await marcar('no_llego')).error).toBeNull()
  expect((await marcar('llego')).error).toBeNull()
  expect((await marcar('cancelada')).error).not.toBeNull()
})

test('reprogramar mueve la cita y no permite traslapes', async () => {
  const e = await crearEstudio()
  const a = ok(await citaManual(e))
  ok(await citaManual(e, { p_hora: '14:00' }))
  const mover = (p_hora: string) => e.cliente.rpc('reprogramar_cita',
    { p_cita: a, p_tatuador: e.tatuador.id, p_fecha: fecha(5), p_hora, p_duracion: 180 })
  expect((await mover('12:00')).error?.code).toBe('23P01')
  expect((await mover('08:00')).error).toBeNull()
  expect(new Date((await leer(e, a)).fin).toISOString()).toBe(`${fecha(5)}T17:00:00.000Z`)
})

test('un dueño no puede actuar sobre citas ni recursos de otro estudio', async () => {
  const [a, b] = await Promise.all([crearEstudio(), crearEstudio()])
  const id = ok(await citaManual(b, { p_pedir_anticipo: true }))
  for (const [f, datos] of [
    ['aprobar_anticipo', {}], ['rechazar_comprobante', { p_motivo: 'x' }], ['marcar_cita', { p_estado: 'cancelada' }],
    ['reprogramar_cita', { p_tatuador: a.tatuador.id, p_fecha: fecha(6), p_hora: '10:00', p_duracion: 60 }],
  ] as const) expect((await a.cliente.rpc(f, { p_cita: id, ...datos })).error, f).not.toBeNull()
  expect((await leer(b, id)).estado).toBe('pendiente')
  expect((await citaManual(b, {}, a.cliente)).error).not.toBeNull()
  expect((await citaManual(a, { p_tatuador: b.tatuador.id })).error).not.toBeNull()
})

test('un horario pendiente vencido se puede volver a ocupar', async () => {
  const e = await crearEstudio()
  const vieja = ok(await citaManual(e, { p_pedir_anticipo: true }))
  await admin.from('citas').update({ vence_en: new Date(Date.now() - 1000).toISOString() }).eq('id', vieja)
  ok(await citaManual(e))
  expect((await leer(e, vieja)).estado).toBe('vencida')
})
