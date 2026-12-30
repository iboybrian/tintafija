import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { admin, datosReserva, ipPropia, llamar, ok, sinDesborde, type Estudio } from '../util'

test('la landing cabe en el celular, muestra el precio y lleva al demo', async ({ page }) => {
  execFileSync('node', ['scripts/demo.mjs'])
  await ipPropia(page)
  await page.goto('/')
  await sinDesborde(page)
  await expect(page.getByText('$17 USD al mes')).toBeVisible()
  const fotos = page.locator('img[src^="/fotos/"]')
  await expect(fotos).toHaveCount(8)
  for (const foto of await fotos.all()) {
    await foto.scrollIntoViewIfNeeded()
    await expect(foto).toHaveJSProperty('naturalWidth', 560)
  }
  await page.getByRole('button', { name: 'Aprobar comprobante' }).click()
  await expect(page.getByText('Confirmada')).toBeVisible()
  await page.getByRole('link', { name: 'Ver un estudio de ejemplo' }).click()
  await expect(page.getByText('No recibe reservas.')).toBeVisible()
  await page.getByText('Inés Ficticia').click()
  await page.getByText('Pequeño (hasta 5 cm)').click()
  await expect(page.getByRole('radio', { name: / [ap]m$/ }).first()).toBeAttached()
  await sinDesborde(page)
  await expect(page.getByRole('button', { name: 'Reservar cita' })).toHaveCount(0)

  // Tampoco acepta reservas si alguien llama la API directo.
  const estudio = ok(await admin.from('estudios').select().eq('slug', 'estudio-demo').single())
  const tatuador = ok(await admin.from('tatuadores').select().eq('estudio_id', estudio.id).limit(1).single())
  const servicio = ok(await admin.from('servicios').select().eq('estudio_id', estudio.id).limit(1).single())
  const r = await llamar('reservas', datosReserva({ estudio, tatuador, servicio } as Estudio, new Date(Date.now() + 2 * 864e5).toISOString()))
  expect(r).toMatchObject({ status: 403, datos: { error: expect.stringContaining('estudio de ejemplo') } })
})

test('una dirección que no existe lo dice', async ({ page }) => {
  await page.goto('/no/existe')
  await expect(page.getByRole('alert')).toContainText('no existe')
})

test('los textos legales se abren sin cuenta y caben en el celular', async ({ page }) => {
  for (const [enlace, titulo] of [['Aviso de privacidad', 'Aviso de privacidad'], ['Términos', 'Términos de uso'], ['Eliminar mi cuenta', 'Eliminar mi cuenta de TintaFija']]) {
    await page.goto('/')
    await page.getByRole('link', { name: enlace }).click()
    await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible()
    await sinDesborde(page)
  }
})
