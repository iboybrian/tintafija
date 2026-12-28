import { expect, test } from '@playwright/test'
import { admin, crearEstudio, ipPropia, ok, PNG, sinDesborde, tocar } from '../util'

test('el cliente reserva desde el celular y ve cómo pagar', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const e = await crearEstudio()
  await e.cliente.from('estudios').update({ instrucciones_pago: 'Pon tu nombre en la descripción' }).eq('id', e.estudio.id)
  ok(await e.cliente.from('metodos_pago').insert([
    { estudio_id: e.estudio.id, nombre: 'Transferencia Banco de Prueba', cuenta: '000-111111-2', titular: 'Ana Prueba', detalle: 'Monetaria en quetzales' },
    { estudio_id: e.estudio.id, nombre: 'Tarjeta', link: 'https://pagos.prueba.test/x' },
  ]).select())
  ok(await e.cliente.from('tatuadores').insert({ estudio_id: e.estudio.id, nombre: 'Beto Sin Horario' }).select())
  await ipPropia(page)
  await page.goto(`/${e.estudio.slug}`)
  await sinDesborde(page)

  await page.getByText('Beto Sin Horario').click()
  await page.getByText('Mediano').click()
  await expect(page.getByText('No hay horarios libres')).toBeVisible()
  await page.getByText('Ana Prueba').click()
  await page.getByRole('radio', { name: / [ap]m$/ }).first().check({ force: true })
  await page.getByLabel('Zona del cuerpo').fill('Hombro')
  await page.getByLabel('Tamaño aproximado').fill('8 cm')
  await page.getByLabel('Tu idea').fill('Una golondrina')
  const foto = { name: 'idea.png', mimeType: 'image/png', buffer: PNG }
  const campoFotos = page.getByLabel('Fotos de referencia')
  await campoFotos.setInputFiles(foto)
  await campoFotos.setInputFiles([foto, foto, foto, foto]) // se suman, hasta 4
  await expect(page.getByRole('img', { name: 'Foto de referencia' })).toHaveCount(4)
  await expect(campoFotos).toBeDisabled()
  await page.getByRole('button', { name: 'Quitar foto 2' }).click()
  await expect(page.getByRole('img', { name: 'Foto de referencia' })).toHaveCount(3)
  await page.getByLabel('Nombre').fill('Lucía')
  await page.getByLabel('WhatsApp').fill('4123 4567')
  await page.getByLabel('Correo').fill(`lucia-${e.estudio.slug}@prueba.test`)
  await page.getByLabel('Acepto la política').check()
  await page.getByLabel('Soy mayor de 18').check()
  await sinDesborde(page)
  await page.screenshot({ path: 'test-results/reservar.png', fullPage: true })
  await tocar(page.getByRole('button', { name: 'Reservar cita' }))

  await expect(page).toHaveURL(/\/cita\//)
  await expect(page.getByText('Pon tu nombre en la descripción')).toBeVisible()
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await page.getByRole('button', { name: 'Copiar 000-111111-2' }).click()
  await expect(page.getByText('Copiado')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('000-111111-2')
  await page.screenshot({ path: 'test-results/pagar.png', fullPage: true })
  await expect(page.getByText('Envía el anticipo')).toContainText(/\d [ap]m\. Si no/)
  await expect(page.getByRole('link', { name: 'Abrir link de pago' })).toHaveAttribute('href', 'https://pagos.prueba.test/x')
  await sinDesborde(page)
  // Turnstile pide 300 px: no debe ensanchar la tarjeta, ni en celulares de 320.
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: 740 })
    await page.reload()
    await expect(page.getByRole('button', { name: 'Subir comprobante' })).toBeEnabled({ timeout: 15_000 })
    const derecha = await page.locator('.hoja').last().evaluate((h) => h.getBoundingClientRect().right)
    expect(derecha, `tarjeta a ${width} px`).toBeLessThanOrEqual(width - 16)
  }
  const cita = ok(await admin.from('citas').select().eq('estudio_id', e.estudio.id).single())
  expect(cita).toMatchObject({ estado: 'pendiente', cliente_whatsapp: '50241234567', zona_cuerpo: 'Hombro' })
  expect(cita.fotos).toEqual(Array(3).fill(expect.stringMatching(/\.jpg$/))) // se achicaron en el celular
})

test('un estudio que no existe da un mensaje claro', async ({ page }) => {
  await ipPropia(page)
  await page.goto('/no-existe-este-estudio')
  await expect(page.getByRole('alert')).toContainText('No encontramos este estudio')
})
