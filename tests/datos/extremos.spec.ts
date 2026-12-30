import { expect, test } from '@playwright/test'
import { admin, anonimo, azar, cadaMinuto, citaManual, crearEstudio, enlaceDe, esperarCorreo, ok, TURNSTILE } from '../util'

test('una fecha extrema de un estudio no detiene los recordatorios de otro', async () => {
  const [a, b] = await Promise.all([crearEstudio(), crearEstudio()])
  const mala = ok(await citaManual(a, { p_fecha: '4714-11-24 BC', p_correo: 'a@prueba.test' }))
  try {
    const cita = ok(await citaManual(b, { p_correo: `b-${azar()}@prueba.test` }))
    const en = (horas: number) => new Date(Date.now() + horas * 36e5).toISOString()
    ok(await admin.from('citas').update({ inicio: en(40), fin: en(42), confirmada_en: en(-24) }).eq('id', cita).select())
    await cadaMinuto()
    expect(ok(await admin.from('correos').select('tipo').eq('cita_id', cita).eq('tipo', 'recordatorio_48'))).toHaveLength(1)
  } finally {
    // Que no quede en la base local si la corrección se rompe.
    ok(await admin.from('citas').delete().eq('id', mala).select())
  }
})

test('los valores que dañan el trabajo compartido se rechazan', async () => {
  const e = await crearEstudio()
  for (const logo_en of ['infinity', '-infinity']) {
    expect((await e.cliente.from('estudios').update({ logo_en }).eq('id', e.estudio.id)).error?.code, logo_en).toBe('23514')
  }
  expect((await e.cliente.from('estudios').update({ logo_en: new Date().toISOString() }).eq('id', e.estudio.id)).error).toBeNull()

  const nombre = `Ab${' '.repeat(1000)}`
  expect((await e.cliente.from('estudios').update({ nombre }).eq('id', e.estudio.id)).error?.code).toBe('23514')
  expect((await e.cliente.from('tatuadores').update({ nombre }).eq('id', e.tatuador.id)).error?.code).toBe('23514')
  expect((await e.cliente.from('servicios').update({ nombre }).eq('id', e.servicio.id)).error?.code).toBe('23514')
  expect((await e.cliente.from('metodos_pago').insert({ estudio_id: e.estudio.id, nombre, cuenta: '1' })).error?.code).toBe('23514')

  // Los dígitos válidos entre basura ya no alcanzan si el texto es larguísimo.
  expect((await citaManual(e, { p_whatsapp: `5555 0000${'x'.repeat(100)}` })).error?.code).toBe('23514')
  ok(await citaManual(e, { p_whatsapp: '+502 (5555) 0000' }))
})

test('la contraseña de quien registró primero un correo ajeno no sirve después de confirmarlo', async () => {
  const email = `ajeno-${azar()}@prueba.test`
  const options = { captchaToken: TURNSTILE }
  ok(await anonimo().auth.signUp({ email, password: 'la-del-intruso-1', options }))
  await fetch(enlaceDe((await esperarCorreo(email, 'Confirma tu cuenta', 15_000)).HTML), { redirect: 'manual' })
  const { error } = await anonimo().auth.signInWithPassword({ email, password: 'la-del-intruso-1', options })
  expect(error?.code).toBe('invalid_credentials')
})
