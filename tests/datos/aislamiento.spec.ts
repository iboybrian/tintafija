import { expect, test } from '@playwright/test'
import { admin, anonimo, azar, crearEstudio, crearUsuario, ok, PNG } from '../util'

const TABLAS = ['estudios', 'tatuadores', 'horarios', 'dias_libres', 'servicios', 'citas', 'comprobantes', 'metodos_pago']

async function insertarCita(e: Awaited<ReturnType<typeof crearEstudio>>, desde: string, hasta: string, estado = 'confirmada') {
  return admin.from('citas').insert({
    estudio_id: e.estudio.id, tatuador_id: e.tatuador.id, servicio_id: e.servicio.id, inicio: desde, fin: hasta,
    estado, origen: 'manual', cliente_nombre: 'Cliente', cliente_whatsapp: '50255550000', anticipo: 200,
    vence_en: estado === 'pendiente' ? '2030-01-01T00:00:00Z' : null,
  }).select().single()
}

test('un estudio no puede leer ni tocar los datos de otro', async () => {
  const [a, b] = await Promise.all([crearEstudio(), crearEstudio()])
  const cita = ok(await insertarCita(b, '2030-03-01T16:00:00Z', '2030-03-01T18:00:00Z'))
  ok(await admin.from('comprobantes').insert({ estudio_id: b.estudio.id, cita_id: cita.id, path: 'x' }).select())
  ok(await admin.from('dias_libres').insert({ estudio_id: b.estudio.id, desde: '2030-01-01', hasta: '2030-01-02' }).select())
  ok(await b.cliente.from('metodos_pago').insert({ estudio_id: b.estudio.id, nombre: 'Banco', cuenta: '1' }).select())
  const ruta = `${b.estudio.id}/${azar()}.png`
  ok(await admin.storage.from('privado').upload(ruta, new Blob(['x'], { type: 'image/png' }), { contentType: 'image/png' }))

  for (const tabla of TABLAS) {
    const columna = tabla === 'estudios' ? 'id' : 'estudio_id'
    // El dueño sí ve lo suyo: así sabemos que la prueba no pasa por estar todo vacío.
    expect(ok(await b.cliente.from(tabla).select().eq(columna, b.estudio.id)), tabla).not.toHaveLength(0)
    expect(ok(await a.cliente.from(tabla).select().eq(columna, b.estudio.id)), tabla).toHaveLength(0)
  }
  expect((await b.cliente.storage.from('privado').download(ruta)).error).toBeNull()
  expect((await a.cliente.storage.from('privado').download(ruta)).error).not.toBeNull()
  expect((await a.cliente.storage.from('privado').createSignedUrl(ruta, 60)).error).not.toBeNull()

  // Logos: cada dueño solo escribe el suyo, solo PNG y solo en su único archivo.
  const png = new Blob([PNG], { type: 'image/png' })
  const logos = (e: typeof a, nombre: string, archivo = png) =>
    e.cliente.storage.from('logos').upload(nombre, archivo, { upsert: true, contentType: archivo.type })
  const logoB = `${b.estudio.id}/logo.png`
  expect((await logos(b, logoB)).error).toBeNull()
  expect((await logos(b, logoB)).error).toBeNull()
  expect((await logos(b, `${b.estudio.id}/otro.png`)).error).not.toBeNull()
  expect((await logos(b, logoB, new Blob(['<svg/>'], { type: 'image/svg+xml' }))).error).not.toBeNull()
  expect((await logos(a, logoB)).error).not.toBeNull()
  await a.cliente.storage.from('logos').remove([logoB])
  expect((await anonimo().storage.from('logos').upload(logoB, png, { upsert: true })).error).not.toBeNull()
  expect((await admin.storage.from('logos').download(logoB)).error).toBeNull()

  expect(ok(await a.cliente.from('servicios').update({ anticipo: 0 }).eq('id', b.servicio.id).select())).toHaveLength(0)
  expect((await a.cliente.from('servicios').insert({ estudio_id: b.estudio.id, nombre: 'Robo', duracion_min: 60, anticipo: 1 })).error).not.toBeNull()
  // Cambiar la cuenta de otro estudio desviaría sus anticipos.
  expect(ok(await a.cliente.from('metodos_pago').update({ cuenta: '666' }).eq('estudio_id', b.estudio.id).select())).toHaveLength(0)
  expect(ok(await a.cliente.from('metodos_pago').delete().eq('estudio_id', b.estudio.id).select())).toHaveLength(0)
  expect((await a.cliente.from('metodos_pago').insert({ estudio_id: b.estudio.id, nombre: 'Robo', cuenta: '666' })).error).not.toBeNull()
  // Ni enlazar un tatuador ajeno a un horario propio.
  expect((await a.cliente.from('horarios').insert(
    { estudio_id: a.estudio.id, tatuador_id: b.tatuador.id, dia_semana: 1, abre: '01:00', cierra: '02:00' })).error).not.toBeNull()
  expect((await a.cliente.from('dias_libres').insert(
    { estudio_id: a.estudio.id, tatuador_id: b.tatuador.id, desde: '2030-01-01', hasta: '2030-01-01' })).error).not.toBeNull()
})

test('el público sin cuenta no entra a ninguna tabla ni función', async () => {
  const e = await crearEstudio()
  const publico = anonimo()
  for (const tabla of [...TABLAS, 'limites', 'correos']) {
    expect((await publico.from(tabla).select()).error, tabla).not.toBeNull()
  }
  for (const f of ['mi_estudio', 'liberar_vencidas']) expect((await publico.rpc(f)).error, f).not.toBeNull()
  expect((await e.cliente.rpc('liberar_vencidas')).error).not.toBeNull()
})

test('el dueño no puede saltarse los estados ni marcarse como demo', async () => {
  const e = await crearEstudio()
  const cita = ok(await insertarCita(e, '2030-03-02T16:00:00Z', '2030-03-02T18:00:00Z'))
  expect((await e.cliente.from('citas').update({ estado: 'llego' }).eq('id', cita.id)).error).not.toBeNull()
  expect((await e.cliente.from('estudios').update({ es_demo: true }).eq('id', e.estudio.id)).error).not.toBeNull()
})

test('la base de datos rechaza citas traslapadas del mismo tatuador', async () => {
  const e = await crearEstudio()
  ok(await insertarCita(e, '2030-03-03T16:00:00Z', '2030-03-03T18:00:00Z', 'pendiente'))
  expect((await insertarCita(e, '2030-03-03T17:59:00Z', '2030-03-03T19:00:00Z')).error?.code).toBe('23P01')
  ok(await insertarCita(e, '2030-03-03T18:00:00Z', '2030-03-03T19:00:00Z')) // pegadas sí se puede
  ok(await insertarCita(e, '2030-03-03T16:30:00Z', '2030-03-03T17:00:00Z', 'cancelada')) // canceladas no ocupan
  const otro = ok(await e.cliente.from('tatuadores').insert({ estudio_id: e.estudio.id, nombre: 'Otro' }).select().single())
  ok(await insertarCita({ ...e, tatuador: otro }, '2030-03-03T16:00:00Z', '2030-03-03T18:00:00Z'))
})

test('valida dirección, zona horaria y WhatsApp del estudio', async () => {
  const e = await crearEstudio()
  expect(e.estudio.whatsapp).toBe('50255551234')
  expect((await e.cliente.from('estudios').update({ zona_horaria: 'Luna/Crater' }).eq('id', e.estudio.id)).error).not.toBeNull()
  const { cliente } = await crearUsuario()
  const base = { nombre: 'Otro estudio', whatsapp: '50255551234' }
  for (const slug of ['panel', 'eliminar-cuenta']) {
    expect((await cliente.from('estudios').insert({ ...base, slug })).error?.code, slug).toBe('23514')
  }
  expect((await cliente.from('estudios').insert({ ...base, slug: e.estudio.slug })).error?.code).toBe('23505')
})
