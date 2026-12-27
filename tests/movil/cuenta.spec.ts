import { expect, test } from '@playwright/test'
import { azar, CLAVE, enlaceDe, esperarCorreo, sinDesborde } from '../util'

test('crea cuenta, confirma el correo, crea su estudio y recupera la contraseña', async ({ page }) => {
  const correo = `nuevo-${azar()}@prueba.test`
  await page.goto('/registro')
  await sinDesborde(page)
  await page.getByLabel('Correo').fill(correo)
  await page.getByLabel('Nueva contraseña').fill(CLAVE)
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByText('Revisa tu correo')).toBeVisible()

  await page.goto(enlaceDe((await esperarCorreo(correo, 'Confirma tu cuenta', 15_000)).HTML))
  await page.getByLabel('Nombre del estudio').fill('Tinta Ñandú 13')
  await expect(page.getByLabel('Dirección de tu página')).toHaveValue('tinta-nandu-13')
  await page.getByLabel('Dirección de tu página').fill(`nandu-${azar()}`)
  await page.getByLabel('WhatsApp del estudio').fill('5555 1234')
  await sinDesborde(page)
  await page.getByRole('button', { name: 'Crear estudio' }).click()
  await expect(page.getByText('Tinta Ñandú 13')).toBeVisible()
  await page.getByRole('button', { name: 'Salir' }).click()

  await expect(page).toHaveURL(/entrar/)
  await page.getByRole('link', { name: 'Olvidé mi contraseña' }).click()
  await expect(page.getByRole('heading', { name: 'Recupera tu contraseña' })).toBeVisible()
  await page.getByLabel('Correo').fill(correo)
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  await page.goto(enlaceDe((await esperarCorreo(correo, 'Cambia tu contraseña', 15_000)).HTML))
  await page.getByLabel('Nueva contraseña').fill('otra-clave-456')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(page.getByText('Contraseña guardada')).toBeVisible()
})

test('sin sesión, el panel manda a entrar y una clave mala da un error claro', async ({ page }) => {
  await page.goto('/panel')
  await expect(page).toHaveURL(/entrar/)
  await page.getByLabel('Correo').fill('nadie@prueba.test')
  await page.getByLabel('Contraseña').fill('no-es-esta')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('alert')).toContainText('no coinciden')
})
