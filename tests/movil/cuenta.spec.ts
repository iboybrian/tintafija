import { expect, test } from '@playwright/test'
import { anonimo, azar, CLAVE, crearEstudio, enlaceDe, entrar, esperarCorreo, ok, sinDesborde, tocar, TURNSTILE } from '../util'

test('crea cuenta, confirma el correo, crea su estudio y recupera la contraseña', async ({ page }) => {
  const correo = `nuevo-${azar()}@prueba.test`
  await page.goto('/registro')
  await sinDesborde(page)
  await page.getByLabel('Correo').fill(correo)
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByText('Revisa tu correo')).toBeVisible()

  await page.goto(enlaceDe((await esperarCorreo(correo, 'Confirma tu cuenta', 15_000)).HTML))
  await page.getByLabel('Nombre del estudio').fill('Tinta Ñandú 13')
  await expect(page.getByLabel('Dirección de tu página')).toHaveValue('tinta-nandu-13')
  await page.getByLabel('Dirección de tu página').fill(`nandu-${azar()}`)
  await page.getByLabel('WhatsApp del estudio').fill('5555 1234')
  await page.getByLabel('Nueva contraseña').fill(CLAVE)
  await sinDesborde(page)
  await page.getByRole('button', { name: 'Crear estudio' }).click()
  await expect(page.getByText('Tinta Ñandú 13')).toBeVisible()
  await page.getByRole('button', { name: 'Salir' }).click()

  await expect(page).toHaveURL(/entrar/)
  await entrar(page, correo) // la contraseña que eligió al crear el estudio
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

test('quien confirma en otro navegador llega a elegir su contraseña', async ({ page, browser }) => {
  const correo = `otro-${azar()}@prueba.test`
  await page.goto('/registro')
  await page.getByLabel('Correo').fill(correo)
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByText('Revisa tu correo')).toBeVisible()

  const otro = await (await browser.newContext()).newPage()
  await otro.goto(enlaceDe((await esperarCorreo(correo, 'Confirma tu cuenta', 15_000)).HTML))
  await expect(otro.getByRole('heading', { name: 'Elige tu contraseña' })).toBeVisible()
  await sinDesborde(otro)
  await otro.getByLabel('Correo').fill(correo)
  await tocar(otro.getByRole('button', { name: 'Enviar enlace' }))
  await expect(otro.getByText('Ábrelo en este mismo navegador')).toBeVisible()
  await otro.goto(enlaceDe((await esperarCorreo(correo, 'Cambia tu contraseña', 15_000)).HTML))
  await otro.getByLabel('Nueva contraseña').fill(CLAVE)
  await otro.getByRole('button', { name: 'Guardar contraseña' }).click()
  await otro.getByRole('link', { name: 'Ir a mi agenda' }).click()
  await expect(otro.getByRole('heading', { name: 'Crea tu estudio' })).toBeVisible()
})

test('un enlace ajeno no cambia la sesión ni la contraseña de otra cuenta', async ({ page }) => {
  const [propia, ajena] = await Promise.all([crearEstudio(), crearEstudio()])
  await entrar(page, propia.correo)
  const { session } = ok(await ajena.cliente.auth.getSession())
  await page.goto('about:blank')
  await page.goto(`/panel#access_token=${session!.access_token}&refresh_token=${session!.refresh_token}&expires_in=3600&token_type=bearer&type=magiclink`)
  await expect(page.getByText(propia.estudio.nombre, { exact: true })).toBeVisible()

  await page.goto('/nueva-clave?code=00000000-0000-0000-0000-000000000000')
  await page.getByLabel('Nueva contraseña').fill('no-debe-guardarse-1')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(page.getByRole('alert')).toContainText('otro navegador')
  ok(await anonimo().auth.signInWithPassword({ email: propia.correo, password: CLAVE, options: { captchaToken: TURNSTILE } }))
})

test('sin sesión, el panel manda a entrar y una clave mala da un error claro', async ({ page }) => {
  await page.goto('/panel')
  await expect(page).toHaveURL(/entrar/)
  await page.getByLabel('Correo').fill('nadie@prueba.test')
  await page.getByLabel('Contraseña').fill('no-es-esta')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('alert')).toContainText('no coinciden')
})

test('elimina la cuenta desde el panel y desde la web, solo si lo confirma', async ({ page }) => {
  const e = await crearEstudio()
  await entrar(page, e.correo)
  await page.getByRole('link', { name: 'Configuración', exact: true }).click()
  await page.getByRole('link', { name: 'Eliminar mi cuenta' }).click()
  await expect(page.getByText(e.correo)).toBeVisible()
  await page.getByRole('link', { name: 'Volver a mi agenda' }).click()
  await page.getByRole('button', { name: 'Salir' }).click()
  await expect(page).toHaveURL(/entrar/)

  await page.goto('/eliminar-cuenta')
  await page.getByRole('link', { name: 'Entrar a mi cuenta' }).click()
  await page.getByLabel('Correo').fill(e.correo)
  await page.getByLabel('Contraseña').fill(CLAVE)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).toHaveURL(/eliminar-cuenta/)
  const boton = page.getByRole('button', { name: 'Eliminar mi cuenta y mis datos' })
  await page.getByLabel('Escribe ELIMINAR').fill('no')
  await boton.click()
  await sinDesborde(page)
  await expect(boton).toBeEnabled() // el navegador no deja enviar
  await page.getByLabel('Escribe ELIMINAR').fill('eliminar')
  await boton.click()
  await expect(page.getByRole('heading', { name: 'Tu cuenta se eliminó' })).toBeVisible()

  await page.goto('/entrar')
  await page.getByLabel('Correo').fill(e.correo)
  await page.getByLabel('Contraseña').fill(CLAVE)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('alert')).toContainText('no coinciden')
})
