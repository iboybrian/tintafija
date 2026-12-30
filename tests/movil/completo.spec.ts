import { expect, test } from '@playwright/test'
import { admin, azar, cadaMinuto, CLAVE, enlaceDe, esperarCorreo, ipPropia, ok, PNG, sinDesborde, tocar } from '../util'

test('de punta a punta: crea estudio, reserva, sube comprobante, aprueba y confirma', async ({ browser }) => {
  test.setTimeout(150_000)
  const id = azar()
  const [correoDueno, correoCliente] = [`duena-${id}@prueba.test`, `clienta-${id}@prueba.test`]
  const dueno = await (await browser.newContext()).newPage()
  const cliente = await (await browser.newContext()).newPage()
  await ipPropia(cliente)

  // La dueña crea su cuenta y su estudio.
  await dueno.goto('/registro')
  await dueno.getByLabel('Correo').fill(correoDueno)
  await dueno.getByRole('button', { name: 'Crear cuenta' }).click()
  await dueno.goto(enlaceDe((await esperarCorreo(correoDueno, 'Confirma tu cuenta', 15_000)).HTML))
  await dueno.getByLabel('Nombre del estudio').fill(`Aguja ${id}`)
  await dueno.getByLabel('WhatsApp del estudio').fill('5555 1234')
  await dueno.getByLabel('Nueva contraseña').fill(CLAVE)
  await dueno.getByRole('button', { name: 'Crear estudio' }).click()

  // Configura tatuador, horario, servicio y pago.
  await dueno.getByRole('link', { name: 'Completar configuración' }).click()
  await dueno.getByLabel('Nuevo tatuador').fill('Marta')
  await dueno.getByRole('button', { name: 'Agregar tatuador' }).click()
  await dueno.getByText('Marta (sin horario)').click()
  for (const dia of ['lunes', 'martes', 'miércoles', 'jueves', 'viernes']) await dueno.getByLabel(dia, { exact: true }).check()
  await dueno.getByRole('button', { name: 'Guardar tatuador' }).click()
  await expect(dueno.getByText('(sin horario)')).toHaveCount(0)
  await dueno.getByLabel('Nombre del servicio').fill('Línea fina')
  await dueno.getByLabel('Anticipo (GTQ)').fill('100')
  await dueno.getByRole('button', { name: 'Agregar servicio' }).click()
  await dueno.getByLabel('Nombre del método').fill('Banco de Prueba')
  await dueno.getByLabel('Número de cuenta').fill('000-111')
  await dueno.getByRole('button', { name: 'Agregar método' }).click()
  await expect(dueno.getByText('Banco de Prueba 000-111')).toBeVisible()

  // La clienta reserva.
  await cliente.goto(`/aguja-${id}`)
  await cliente.getByText('Línea fina').click()
  await cliente.getByRole('radio', { name: / [ap]m$/ }).first().check({ force: true })
  await cliente.getByLabel('Zona del cuerpo').fill('Muñeca')
  await cliente.getByLabel('Tamaño aproximado').fill('3 cm')
  await cliente.getByLabel('Tu idea').fill('Una luna')
  await cliente.getByLabel('Nombre').fill('Sofía')
  await cliente.getByLabel('WhatsApp').fill('41112222')
  await cliente.getByLabel('Correo').fill(correoCliente)
  await cliente.getByLabel('Acepto la política').check()
  await cliente.getByLabel('Soy mayor de 18').check()
  await tocar(cliente.getByRole('button', { name: 'Reservar cita' }))
  await expect(cliente.getByText('000-111', { exact: true })).toBeVisible()

  // Aquí no se empuja nada: el correo sale por la tarea programada real de la base de datos.
  await cliente.goto(enlaceDe((await esperarCorreo(correoCliente, 'Sube tu comprobante')).HTML))
  await cliente.getByLabel('Tu comprobante').setInputFiles({ name: 'pago.png', mimeType: 'image/png', buffer: PNG })
  await tocar(cliente.getByRole('button', { name: 'Subir comprobante' }))
  await expect(cliente.getByText('Recibimos tu comprobante')).toBeVisible()
  await sinDesborde(cliente)

  // La dueña recibe el aviso, rechaza, la clienta corrige y la dueña aprueba.
  await cadaMinuto()
  await dueno.goto(enlaceDe((await esperarCorreo(correoDueno, 'Comprobante por revisar')).HTML))
  await expect(dueno.getByRole('img', { name: 'Comprobante' })).toBeVisible()
  await sinDesborde(dueno)
  await dueno.getByRole('button', { name: 'Rechazar' }).click()
  await dueno.getByLabel('Motivo del rechazo').fill('La foto está cortada.')
  await dueno.getByRole('button', { name: 'Rechazar comprobante' }).click()
  await expect(dueno.getByText('Pendiente', { exact: true })).toBeVisible()

  await cliente.reload()
  await expect(cliente.getByText('La foto está cortada.')).toBeVisible()
  await cliente.getByLabel('Tu comprobante').setInputFiles({ name: 'pago.png', mimeType: 'image/png', buffer: PNG })
  await tocar(cliente.getByRole('button', { name: 'Subir comprobante' }))
  await expect(cliente.getByText('Recibimos tu comprobante')).toBeVisible()

  await dueno.goto('/panel')
  await dueno.getByRole('link', { name: 'Sofía' }).first().click()
  await dueno.getByRole('button', { name: 'Aprobar comprobante' }).click()
  await expect(dueno.getByText('Confirmada', { exact: true })).toBeVisible()

  await cadaMinuto()
  await esperarCorreo(correoCliente, 'está confirmada')
  await cliente.reload()
  await expect(cliente.getByText('Tu cita está confirmada')).toBeVisible()
  const estudio = ok(await admin.from('estudios').select('id').eq('slug', `aguja-${id}`).single())
  expect(ok(await admin.from('citas').select().eq('estudio_id', estudio.id).single()))
    .toMatchObject({ estado: 'confirmada', cliente_nombre: 'Sofía', anticipo: 100 })
})
