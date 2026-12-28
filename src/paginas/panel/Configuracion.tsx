import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Aviso, Campo, EnlacesLegales } from '../../componentes/ui'
import { dinero, duracion, nombreDia } from '../../lib/formato'
import { quitarLogo, subirLogo, urlLogo } from '../../lib/logo'
import { mensajeError, supabase } from '../../lib/supabase'
import type { DiaLibre, Horario, MetodoPago, Servicio, Tatuador } from '../../lib/tipos'
import { usarPanel } from './contexto'

type R = PromiseLike<{ error: { code?: string; message: string } | null }>
const texto = (d: FormData, c: string) => String(d.get(c) ?? '').trim()

/** Formulario que guarda, avisa y recarga. `limpiar` lo vacía para agregar otro. */
function Guardar({ boton, limpiar, guardar, children }: {
  boton: string
  limpiar?: boolean
  guardar: (d: FormData) => R
  children: ReactNode
}) {
  const [estado, setEstado] = useState<{ tipo: 'error' | 'bien'; texto: string }>()
  const [ocupado, setOcupado] = useState(false)
  async function enviar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    const form = ev.currentTarget
    setOcupado(true)
    const { error } = await guardar(new FormData(form))
    setOcupado(false)
    setEstado(error ? { tipo: 'error', texto: mensajeError(error) } : { tipo: 'bien', texto: 'Guardado.' })
    if (!error && limpiar) form.reset()
  }
  return (
    <form onSubmit={enviar} onChange={() => setEstado(undefined)} className="grid gap-4">
      {children}
      {estado && <Aviso tipo={estado.tipo}>{estado.texto}</Aviso>}
      <button className="boton justify-self-start" disabled={ocupado}>{boton}</button>
    </form>
  )
}

const DIAS = [1, 2, 3, 4, 5, 6, 0]
// 2023-01-01 fue domingo (0).
const nombreSemana = (d: number) => nombreDia(`2023-01-0${d + 1}`, { weekday: 'long' })

function FichaTatuador({ t, horarios, recargar }: { t: Tatuador; horarios: Horario[]; recargar: () => Promise<void> }) {
  const { estudio } = usarPanel()
  async function guardar(d: FormData) {
    const filas = DIAS.filter((dia) => d.has(`d${dia}`)).map((dia_semana) => ({
      estudio_id: estudio.id, tatuador_id: t.id, dia_semana, abre: texto(d, `a${dia_semana}`), cierra: texto(d, `c${dia_semana}`),
    }))
    if (filas.some((f) => f.cierra <= f.abre)) {
      return { error: { code: 'P0001', message: 'La hora de salida debe ser después de la de entrada.' } }
    }
    const pasos = [
      () => supabase.from('tatuadores').update({ nombre: texto(d, 'nombre'), activo: d.has('activo') }).eq('id', t.id),
      () => supabase.from('horarios').upsert(filas),
      () => supabase.from('horarios').delete().eq('tatuador_id', t.id)
        .not('dia_semana', 'in', `(${filas.map((f) => f.dia_semana).join(',') || -1})`),
    ]
    for (const paso of pasos) {
      const { error } = await paso()
      if (error) return { error }
    }
    await recargar()
    return { error: null }
  }
  return (
    <details className="border-t border-linea py-3">
      <summary className="font-semibold">{t.nombre}{!t.activo && ' (inactivo)'}{t.activo && !horarios.length && ' (sin horario)'}</summary>
      <div className="pt-4">
        <Guardar boton="Guardar tatuador" guardar={guardar}>
          <Campo etiqueta="Nombre">
            {(p) => <input {...p} name="nombre" required minLength={2} maxLength={80} defaultValue={t.nombre} className="entrada" />}
          </Campo>
          <fieldset className="grid gap-2">
            <legend className="mb-2 font-medium">Días y horas de trabajo</legend>
            {DIAS.map((dia) => {
              const h = horarios.find((x) => x.dia_semana === dia)
              const nombre = nombreSemana(dia)
              return (
                <div key={dia} className="group grid grid-cols-2 items-center gap-2 sm:grid-cols-[9rem_1fr_1fr]">
                  <label className="col-span-2 flex min-h-11 items-center gap-3 sm:col-span-1">
                    <input type="checkbox" name={`d${dia}`} defaultChecked={!!h} className="size-5" />
                    <span className="inline-block first-letter:uppercase">{nombre}</span>
                  </label>
                  <input type="time" name={`a${dia}`} aria-label={`Entrada ${nombre}`} required
                    defaultValue={h?.abre.slice(0, 5) ?? '10:00'} className="entrada group-has-[[type=checkbox]:not(:checked)]:hidden" />
                  <input type="time" name={`c${dia}`} aria-label={`Salida ${nombre}`} required
                    defaultValue={h?.cierra.slice(0, 5) ?? '18:00'} className="entrada group-has-[[type=checkbox]:not(:checked)]:hidden" />
                </div>
              )
            })}
          </fieldset>
          <label className="flex items-center gap-3">
            <input type="checkbox" name="activo" defaultChecked={t.activo} className="size-5" /> Recibe reservas
          </label>
        </Guardar>
      </div>
    </details>
  )
}

function CamposServicio({ s, moneda }: { s?: Servicio; moneda: string }) {
  return (
    <>
      <Campo etiqueta="Nombre del servicio">
        {(p) => <input {...p} name="nombre" required minLength={2} maxLength={80} defaultValue={s?.nombre} className="entrada" />}
      </Campo>
      <div className="grid grid-cols-2 gap-4">
        <Campo etiqueta="Minutos">
          {(p) => <input {...p} name="duracion" type="number" inputMode="numeric" required min={15} max={720} step={15}
            defaultValue={s?.duracion_min ?? 60} className="entrada" />}
        </Campo>
        <Campo etiqueta={`Anticipo (${moneda})`}>
          {(p) => <input {...p} name="anticipo" type="number" inputMode="decimal" required min={0} step="0.01"
            defaultValue={s?.anticipo} className="entrada" />}
        </Campo>
      </div>
    </>
  )
}
const datosServicio = (d: FormData) => ({
  nombre: texto(d, 'nombre'), duracion_min: Number(d.get('duracion')), anticipo: Number(d.get('anticipo')),
})

function CamposMetodo({ m }: { m?: MetodoPago }) {
  return (
    <>
      <Campo etiqueta="Nombre del método" ayuda="Por ejemplo: Transferencia Banco Industrial, Tigo Money o Tarjeta.">
        {(p) => <input {...p} name="nombre" required minLength={2} maxLength={60} defaultValue={m?.nombre} className="entrada" />}
      </Campo>
      <Campo etiqueta="Número de cuenta, teléfono o correo" ayuda="El cliente lo copia con un toque. Nunca pongas claves ni el número de tu tarjeta.">
        {(p) => <input {...p} name="cuenta" maxLength={80} defaultValue={m?.cuenta ?? ''} className="entrada" />}
      </Campo>
      <Campo etiqueta="A nombre de">
        {(p) => <input {...p} name="titular" maxLength={120} defaultValue={m?.titular ?? ''} className="entrada" />}
      </Campo>
      <Campo etiqueta="Detalles" ayuda="Por ejemplo: cuenta monetaria en quetzales.">
        {(p) => <input {...p} name="detalle" maxLength={300} defaultValue={m?.detalle ?? ''} className="entrada" />}
      </Campo>
      <Campo etiqueta="Link de pago" ayuda="Si cobras con un link de tu banco, Recurrente, PayPal u otro.">
        {(p) => <input {...p} name="link" type="url" pattern="https://.*" title="Debe empezar con https://" maxLength={500}
          placeholder="https://" defaultValue={m?.link ?? ''} className="entrada" />}
      </Campo>
    </>
  )
}
const datosMetodo = (d: FormData) => ({
  nombre: texto(d, 'nombre'), cuenta: texto(d, 'cuenta') || null, titular: texto(d, 'titular') || null,
  detalle: texto(d, 'detalle') || null, link: texto(d, 'link') || null,
})

export function Configuracion() {
  const { estudio: e, tatuadores, servicios, metodos, recargar } = usarPanel()
  const [horarios, setHorarios] = useState<Horario[]>()
  const [libres, setLibres] = useState<DiaLibre[]>([])
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    const [h, l] = await Promise.all([
      supabase.from('horarios').select(),
      supabase.from('dias_libres').select().gte('hasta', new Date().toISOString().slice(0, 10)).order('desde'),
    ])
    const fallo = h.error ?? l.error
    if (fallo) return setError(mensajeError(fallo))
    setHorarios(h.data!)
    setLibres(l.data!)
  }, [])
  useEffect(() => { cargar() }, [cargar])

  const todo = async () => { await Promise.all([recargar(), cargar()]) }
  /** Recarga después de guardar bien. */
  const luego = async (r: R) => {
    const { error } = await r
    if (!error) await todo()
    return { error }
  }
  const guardarMetodo = (guardar: (datos: ReturnType<typeof datosMetodo>) => R) => async (d: FormData) => {
    const datos = datosMetodo(d)
    if (!datos.cuenta && !datos.detalle && !datos.link) {
      return { error: { code: 'P0001', message: 'Agrega un número de cuenta, un detalle o un link.' } }
    }
    return luego(guardar(datos))
  }

  return (
    <div className="grid max-w-2xl gap-6">
      <h1>Configuración</h1>
      <Aviso>{error}</Aviso>

      <section className="hoja grid gap-2">
        <h2>Tatuadores</h2>
        {horarios && tatuadores.map((t) => (
          <FichaTatuador key={t.id} t={t} horarios={horarios.filter((h) => h.tatuador_id === t.id)} recargar={todo} />
        ))}
        <div className="border-t border-linea pt-4">
          <Guardar boton="Agregar tatuador" limpiar
            guardar={(d) => luego(supabase.from('tatuadores').insert({ estudio_id: e.id, nombre: texto(d, 'nombre') }))}>
            <Campo etiqueta="Nuevo tatuador" ayuda="Después de agregarlo, abre su nombre y marca sus horas de trabajo.">
              {(p) => <input {...p} name="nombre" required minLength={2} maxLength={80} className="entrada" />}
            </Campo>
          </Guardar>
        </div>
      </section>

      <section className="hoja grid gap-2">
        <h2>Servicios</h2>
        {servicios.map((s) => (
          <details key={s.id} className="border-t border-linea py-3">
            <summary>
              <span className="font-semibold">{s.nombre}{!s.activo && ' (inactivo)'}</span>
              <span className="text-gris"> {duracion(s.duracion_min)}, anticipo {dinero(s.anticipo, e.moneda)}</span>
            </summary>
            <div className="pt-4">
              <Guardar boton="Guardar servicio" guardar={(d) => luego(
                supabase.from('servicios').update({ ...datosServicio(d), activo: d.has('activo') }).eq('id', s.id))}>
                <CamposServicio s={s} moneda={e.moneda} />
                <label className="flex items-center gap-3">
                  <input type="checkbox" name="activo" defaultChecked={s.activo} className="size-5" /> Se puede reservar
                </label>
              </Guardar>
            </div>
          </details>
        ))}
        <details className="border-t border-linea py-3" open={servicios.length === 0}>
          <summary className="enlace">Agregar servicio</summary>
          <div className="pt-4">
            <Guardar boton="Agregar servicio" limpiar
              guardar={(d) => luego(supabase.from('servicios').insert({ estudio_id: e.id, ...datosServicio(d) }))}>
              <CamposServicio moneda={e.moneda} />
            </Guardar>
          </div>
        </details>
      </section>

      <section className="hoja grid gap-4">
        <h2>Días libres</h2>
        <ul className="grid gap-2">
          {libres.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3">
              <span>
                {nombreDia(l.desde, { day: 'numeric', month: 'short', year: 'numeric' })}
                {l.hasta !== l.desde && ` al ${nombreDia(l.hasta, { day: 'numeric', month: 'short', year: 'numeric' })}`}
                {`, ${tatuadores.find((t) => t.id === l.tatuador_id)?.nombre ?? 'todo el estudio'}`}
                {l.motivo && ` (${l.motivo})`}
              </span>
              <button className="enlace min-h-11" onClick={async () => {
                const { error } = await luego(supabase.from('dias_libres').delete().eq('id', l.id))
                setError(error ? mensajeError(error) : '')
              }}>Quitar</button>
            </li>
          ))}
        </ul>
        <Guardar boton="Agregar día libre" limpiar guardar={(d) => luego(supabase.from('dias_libres').insert({
          estudio_id: e.id, tatuador_id: texto(d, 'quien') || null, desde: texto(d, 'desde'),
          hasta: texto(d, 'hasta') || texto(d, 'desde'), motivo: texto(d, 'motivo') || null,
        }))}>
          <Campo etiqueta="¿Quién descansa?">
            {(p) => (
              <select {...p} name="quien" className="entrada">
                <option value="">Todo el estudio</option>
                {tatuadores.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
              </select>
            )}
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Desde">{(p) => <input {...p} name="desde" type="date" required className="entrada" />}</Campo>
            <Campo etiqueta="Hasta" ayuda="Vacío si es un solo día.">{(p) => <input {...p} name="hasta" type="date" className="entrada" />}</Campo>
          </div>
          <Campo etiqueta="Motivo (opcional)" ayuda="Solo lo ves tú. No cancela citas ya hechas.">
            {(p) => <input {...p} name="motivo" maxLength={120} className="entrada" />}
          </Campo>
        </Guardar>
      </section>

      <section className="hoja grid gap-2">
        <h2>Métodos de pago</h2>
        <p className="text-sm text-gris">Tu cliente los ve al reservar, paga por su cuenta y sube el comprobante. El dinero va directo a ti: TintaFija nunca lo recibe.</p>
        {metodos.map((m) => (
          <details key={m.id} className="border-t border-linea py-3">
            <summary className="wrap-anywhere">
              <span className="font-semibold">{m.nombre}</span>
              <span className="text-gris"> {m.cuenta ?? m.link ?? m.detalle}</span>
            </summary>
            <div className="grid gap-2 pt-4">
              <Guardar boton="Guardar método" guardar={guardarMetodo((datos) => supabase.from('metodos_pago').update(datos).eq('id', m.id))}>
                <CamposMetodo m={m} />
              </Guardar>
              <button className="enlace min-h-11 justify-self-start" onClick={async () => {
                const { error } = await luego(supabase.from('metodos_pago').delete().eq('id', m.id))
                setError(error ? mensajeError(error) : '')
              }}>Quitar método</button>
            </div>
          </details>
        ))}
        <details className="border-t border-linea py-3" open={metodos.length === 0}>
          <summary className="enlace">Agregar método de pago</summary>
          <div className="pt-4">
            <Guardar boton="Agregar método" limpiar
              guardar={guardarMetodo((datos) => supabase.from('metodos_pago').insert({ estudio_id: e.id, ...datos }))}>
              <CamposMetodo />
            </Guardar>
          </div>
        </details>
      </section>

      <section className="hoja grid gap-4">
        <h2>Anticipo</h2>
        <Guardar boton="Guardar anticipo" guardar={(d) => luego(supabase.from('estudios').update({
          instrucciones_pago: texto(d, 'instrucciones'),
          politica_anticipo: texto(d, 'politica'), horas_bloqueo: Number(d.get('horas')),
        }).eq('id', e.id))}>
          <Campo etiqueta="Indicaciones para pagar (opcional)" ayuda="Salen debajo de tus métodos de pago. Por ejemplo: escribe tu nombre en la descripción.">
            {(p) => <textarea {...p} name="instrucciones" rows={3} maxLength={2000} defaultValue={e.instrucciones_pago} className="entrada" />}
          </Campo>
          <Campo etiqueta="Política de anticipo" ayuda="El cliente debe aceptarla para reservar.">
            {(p) => <textarea {...p} name="politica" required minLength={10} maxLength={2000} rows={4} defaultValue={e.politica_anticipo} className="entrada" />}
          </Campo>
          <Campo etiqueta="Horas para subir el comprobante" ayuda="Si no llega a tiempo, el horario se libera solo.">
            {(p) => <input {...p} name="horas" type="number" inputMode="numeric" required min={1} max={168} defaultValue={e.horas_bloqueo} className="entrada" />}
          </Campo>
        </Guardar>
      </section>

      <section className="hoja grid gap-4">
        <h2>Estudio</h2>
        <Guardar boton="Guardar estudio" guardar={(d) => luego(supabase.from('estudios').update({
          nombre: texto(d, 'nombre'), slug: texto(d, 'slug'), whatsapp: texto(d, 'whatsapp'),
          zona_horaria: texto(d, 'zona'), moneda: texto(d, 'moneda').toUpperCase(),
        }).eq('id', e.id))}>
          <Campo etiqueta="Nombre del estudio">
            {(p) => <input {...p} name="nombre" required minLength={2} maxLength={80} defaultValue={e.nombre} className="entrada" />}
          </Campo>
          <Campo etiqueta="Dirección de tu página" ayuda="Si la cambias, el link anterior deja de funcionar.">
            {(p) => <input {...p} name="slug" required minLength={3} maxLength={40} pattern="[a-z0-9]+(-[a-z0-9]+)*"
              title="Solo minúsculas, números y guiones" autoCapitalize="none" defaultValue={e.slug} className="entrada" />}
          </Campo>
          <Campo etiqueta="WhatsApp del estudio" ayuda="Si no es de Guatemala, incluye el código de país.">
            {(p) => <input {...p} name="whatsapp" type="tel" required defaultValue={`+${e.whatsapp}`} className="entrada" />}
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Zona horaria">
              {(p) => (
                <select {...p} name="zona" defaultValue={e.zona_horaria} className="entrada">
                  {Intl.supportedValuesOf('timeZone').filter((z) => z.startsWith('America/') || z === e.zona_horaria)
                    .map((z) => <option key={z} value={z}>{z.replace('America/', '').replaceAll('_', ' ')}</option>)}
                </select>
              )}
            </Campo>
            <Campo etiqueta="Moneda">
              {(p) => (
                <select {...p} name="moneda" defaultValue={e.moneda} className="entrada">
                  {Intl.supportedValuesOf('currency').map((m) => (
                    <option key={m} value={m}>{m} {new Intl.DisplayNames('es', { type: 'currency' }).of(m)}</option>
                  ))}
                </select>
              )}
            </Campo>
          </div>
        </Guardar>
      </section>

      <section className="hoja grid gap-4">
        <h2>Logo</h2>
        {e.logo_en && (
          <div className="grid justify-items-start gap-3">
            <img src={urlLogo(e)!} alt={`Logo de ${e.nombre}`} width={220} height={110} className="rounded-lg bg-tinta p-3" />
            <button className="enlace min-h-11" onClick={async () => {
              const { error } = await luego(quitarLogo(e))
              setError(error ? mensajeError(error) : '')
            }}>Quitar logo</button>
          </div>
        )}
        <Guardar boton="Guardar logo" limpiar guardar={(d) => luego(subirLogo(e, d.get('logo') as File))}>
          <Campo etiqueta={e.logo_en ? 'Cambiar logo' : 'Imagen del logo'} ayuda="PNG, JPG o WebP. Sale arriba de los correos que reciben tus clientes.">
            {(p) => <input {...p} name="logo" type="file" required accept="image/png,image/jpeg,image/webp" className="entrada" />}
          </Campo>
        </Guardar>
      </section>

      <section className="hoja grid gap-2">
        <h2>Privacidad y cuenta</h2>
        <EnlacesLegales />
      </section>
    </div>
  )
}
