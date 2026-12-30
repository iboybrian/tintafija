import { expect, test } from '@playwright/test'
import { admin, cadaMinuto, citaManual, crearEstudio, crearUsuario, azar, entrar, esperarCorreo, fecha, ok, reservar, sinDesborde } from '../util'

test('el dueño configura su estudio desde cero en el celular', async ({ page }) => {
  const { cliente, correo } = await crearUsuario()
  const slug = `cero-${azar()}`
  ok(await cliente.from('estudios').insert({ nombre: 'Estudio Cero', slug, whatsapp: '55551234' }).select())
  await entrar(page, correo)
  await page.getByRole('link', { name: 'Completar configuración' }).click()

  await page.getByLabel('Nuevo tatuador').fill('Luis Pérez')
  await page.getByRole('button', { name: 'Agregar tatuador' }).click()
  await page.getByText('Luis Pérez (sin horario)').click()
  await expect(page.getByLabel('Entrada martes')).toBeHidden()
  await page.getByLabel('martes', { exact: true }).check()
  await expect(page.getByLabel('Entrada lunes')).toBeHidden()
  await page.getByLabel('Entrada martes').fill('09:00')
  await page.getByLabel('Salida martes').fill('08:00')
  await page.getByRole('button', { name: 'Guardar tatuador' }).click()
  await expect(page.getByRole('alert')).toContainText('después')
  await page.getByLabel('Salida martes').fill('17:00')
  await page.getByRole('button', { name: 'Guardar tatuador' }).click()
  await expect(page.getByText('(sin horario)')).toHaveCount(0)
  await sinDesborde(page)

  await page.getByLabel('Nombre del servicio').fill('Pequeño')
  await page.getByLabel('Minutos', { exact: true }).fill('90')
  await page.getByLabel('Anticipo (GTQ)').fill('150')
  await page.getByRole('button', { name: 'Agregar servicio' }).click()
  await expect(page.getByText('1 h 30 min')).toBeVisible()

  await page.getByLabel('Desde').fill(fecha(10))
  await page.getByRole('button', { name: 'Agregar día libre' }).click()
  await expect(page.getByText('todo el estudio', { exact: false }).first()).toBeVisible()

  const metodos = async () => ok(await cliente.from('metodos_pago').select().order('creado_en'))
  await page.getByLabel('Nombre del método').fill('Tarjeta')
  await page.getByRole('button', { name: 'Agregar método' }).click()
  await expect(page.getByRole('alert')).toContainText('Agrega un número de cuenta')
  await page.getByLabel('Link de pago').fill('https://pagos.prueba.test/x')
  await page.getByRole('button', { name: 'Agregar método' }).click()
  await page.getByText('Tarjeta https://pagos.prueba.test/x').click()
  const ficha = page.locator('details', { hasText: 'Tarjeta https' })
  await ficha.getByLabel('Número de cuenta').fill('000-111')
  await ficha.getByRole('button', { name: 'Guardar método' }).click()
  await expect.poll(metodos).toEqual([expect.objectContaining({ nombre: 'Tarjeta', cuenta: '000-111', link: 'https://pagos.prueba.test/x' })])
  await sinDesborde(page)
  await page.screenshot({ path: 'test-results/metodos.png', fullPage: true })
  await page.getByRole('button', { name: 'Quitar método' }).click()
  await expect(page.getByText('Tarjeta 000-111')).toHaveCount(0)
  expect(await metodos()).toEqual([])
  await page.getByLabel('Nombre del método').fill('Banco de prueba')
  await page.getByLabel('Número de cuenta').fill('000')
  await page.getByRole('button', { name: 'Agregar método' }).click()
  await expect.poll(metodos).toHaveLength(1)

  const horario = ok(await cliente.from('horarios').select())
  expect(horario).toEqual([expect.objectContaining({ dia_semana: 2, abre: '09:00:00', cierra: '17:00:00' })])
  expect(ok(await cliente.from('dias_libres').select())).toHaveLength(1)

  await page.getByRole('button', { name: 'Quitar' }).click()
  await expect(page.getByRole('button', { name: 'Quitar' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Agenda' }).click()
  await expect(page.getByText('te falta')).toHaveCount(0)
})

test('crea una cita a mano, avisa si se traslapa, la mueve y la cancela', async ({ page }) => {
  const e = await crearEstudio()
  ok(await citaManual(e))
  await entrar(page, e.correo)
  await page.getByRole('link', { name: 'Nueva cita' }).click()
  await page.getByLabel('Servicio').selectOption({ label: 'Mediano' })
  await expect(page.getByLabel('Duración (minutos)')).toHaveValue('120')
  await page.getByLabel('Fecha').fill(fecha(5))
  await page.getByLabel('Hora', { exact: true }).fill('11:00')
  await page.getByLabel('Nombre del cliente').fill('María José')
  await page.getByLabel('WhatsApp del cliente').fill('4444 3333')
  await sinDesborde(page)
  await page.getByRole('button', { name: 'Crear cita' }).click()
  await expect(page.getByRole('alert')).toContainText('ya tiene una cita')
  await page.getByLabel('Hora', { exact: true }).fill('15:00')
  await page.getByRole('button', { name: 'Crear cita' }).click()

  await expect(page.getByRole('heading', { name: 'María José' })).toBeVisible()
  await sinDesborde(page)
  await expect(page.getByRole('link', { name: 'Escribir por WhatsApp' }))
    .toHaveAttribute('href', /^https:\/\/wa\.me\/50244443333\?text=Hola%2C%20Mar/)
  await page.getByRole('button', { name: 'Cambiar horario' }).click()
  await page.getByLabel('Hora', { exact: true }).fill('17:30')
  await page.getByRole('button', { name: 'Guardar horario' }).click()
  await expect(page.getByText('5:30')).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar cita' }).click()
  await page.getByRole('button', { name: 'Sí, cancelar cita' }).click()
  await expect(page.getByText('Cancelada', { exact: true })).toBeVisible()
})

test('la agenda muestra la semana, los anticipos y la inasistencia', async ({ page }) => {
  const e = await crearEstudio()
  const id = ok(await citaManual(e, { p_pedir_anticipo: true, p_fecha: fecha(7), p_nombre: 'Con Anticipo' }))
  ok(await citaManual(e, { p_pedir_anticipo: true, p_fecha: fecha(7), p_hora: '14:00', p_nombre: 'Sin Anticipo' }))
  await e.cliente.rpc('aprobar_anticipo', { p_cita: id })
  for (const [hora, estado] of [['08:00', 'llego'], ['10:00', 'llego'], ['12:00', 'llego'], ['14:00', 'no_llego']]) {
    const pasada = ok(await citaManual(e, { p_fecha: fecha(-20), p_hora: hora }))
    expect((await e.cliente.rpc('marcar_cita', { p_cita: pasada, p_estado: estado })).error).toBeNull()
  }
  await entrar(page, e.correo)
  await expect(page.getByText('25 %')).toBeVisible()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await expect(page.getByText('Con Anticipo')).toBeVisible()
  await expect(page.getByText('Sin Anticipo')).toBeVisible()
  await expect(page.getByText(/Q\s?200\.00/)).toBeVisible()
  await sinDesborde(page)
  await page.screenshot({ path: 'test-results/agenda.png', fullPage: true })
})

test('el directorio junta las citas de cada cliente y muestra los anticipos pendientes', async ({ page }) => {
  const e = await crearEstudio()
  const maria = { p_nombre: 'María José', p_whatsapp: '4444 3333' }
  const pasada = ok(await citaManual(e, { ...maria, p_fecha: fecha(-20) }))
  expect((await e.cliente.rpc('marcar_cita', { p_cita: pasada, p_estado: 'llego' })).error).toBeNull()
  ok(await citaManual(e, { ...maria, p_fecha: fecha(7), p_pedir_anticipo: true }))
  ok(await citaManual(e, { p_nombre: 'Pedro Sin Deuda', p_whatsapp: '3333 2222', p_fecha: fecha(8) }))

  await entrar(page, e.correo)
  await page.getByRole('link', { name: 'Clientes' }).click()
  await expect(page.getByRole('heading', { name: 'Clientes (2)' })).toBeVisible()
  await expect(page.getByText(/Debe Q\s?200\.00/)).toBeVisible()
  await page.getByText('María José').click()
  await expect(page.getByText('2 citas')).toBeVisible()
  await expect(page.getByText(/Anticipo Q\s?200\.00 por pagar/)).toBeVisible()
  await sinDesborde(page)
  await page.screenshot({ path: 'test-results/clientes.png', fullPage: true })

  await page.getByLabel('Buscar cliente').fill('3333 2222')
  await expect(page.getByText('Pedro Sin Deuda')).toBeVisible()
  await expect(page.getByText('María José')).toHaveCount(0)
  await page.getByLabel('Buscar cliente').fill('maria')
  await expect(page.getByText('María José')).toBeVisible()
  await page.getByLabel('Buscar cliente').fill('')
  await page.getByLabel(/Con anticipo pendiente/).check()
  await expect(page.getByText('Pedro Sin Deuda')).toHaveCount(0)
})

test('sube su logo, sale en los correos del cliente y lo puede quitar', async ({ page }) => {
  const e = await crearEstudio()
  const logo = async () => ok(await admin.from('estudios').select('logo_en').eq('id', e.estudio.id).single()).logo_en
  await entrar(page, e.correo)
  await page.goto('/panel/configuracion')
  const campo = page.getByLabel(/Imagen del logo|Cambiar logo/)
  await campo.setInputFiles({ name: 'no.png', mimeType: 'image/png', buffer: Buffer.from('no es imagen') })
  await page.getByRole('button', { name: 'Guardar logo' }).click()
  await expect(page.getByRole('alert')).toContainText('No pudimos leer esa imagen')

  // Logo negro sin fondo: se perdería sobre el correo negro, así que debe quedar con fondo blanco.
  const negro = await page.evaluate(() => {
    const l = document.createElement('canvas')
    l.width = 300
    l.height = 100
    l.getContext('2d')!.fillRect(100, 25, 100, 50)
    return l.toDataURL('image/png').split(',')[1]
  })
  await campo.setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from(negro, 'base64') })
  await page.getByRole('button', { name: 'Guardar logo' }).click()
  const imagen = page.getByRole('img', { name: /^Logo de/ })
  await expect(imagen).toBeVisible()
  await expect.poll(() => imagen.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([440, 220])
  const pixeles = await page.evaluate(async (src) => {
    const i = await createImageBitmap(await (await fetch(src)).blob())
    const c = Object.assign(document.createElement('canvas'), { width: 440, height: 220 }).getContext('2d')!
    c.drawImage(i, 0, 0)
    return [[60, 110], [220, 110]].map(([x, y]) => [...c.getImageData(x, y, 1, 1).data])
  }, (await imagen.getAttribute('src'))!)
  expect(pixeles).toEqual([[255, 255, 255, 255], [0, 0, 0, 255]])
  await sinDesborde(page)

  const { cita } = await reservar(e)
  await cadaMinuto()
  const correo = await esperarCorreo(cita.cliente_correo, 'Sube tu comprobante')
  expect(correo.HTML).toContain(`/logos/${e.estudio.id}/logo.png?v=${Math.floor(Date.parse(await logo()) / 1000)}`)

  await page.getByRole('button', { name: 'Quitar logo' }).click()
  await expect(imagen).toHaveCount(0)
  expect(await logo()).toBeNull()
})
