import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Mandala } from '../componentes/Mandala'
import { Turnstile } from '../componentes/Turnstile'
import { Aviso, Campo, Cargando, Inicial } from '../componentes/ui'
import { diaLocal, dinero, duracion, fechaHora, hora, hora24, nombreDia, sumarDias } from '../lib/formato'
import { achicar, pedir, type EstudioPublico } from '../lib/publico'

function Opcion({ nombre, valor, elegido, elegir, children }: {
  nombre: string
  valor: string
  elegido: boolean
  elegir: () => void
  children: ReactNode
}) {
  return (
    <label className="relative flex min-h-11 group cursor-pointer items-center justify-center rounded-xl border border-linea bg-white px-3 py-2 transition-colors hover:border-tinta has-checked:border-tinta has-checked:bg-tinta has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-tinta">
      <input type="radio" name={nombre} value={valor} checked={elegido} onChange={elegir} className="sr-only" />
      {children}
    </label>
  )
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="hoja grid min-w-0 grid-cols-1 gap-4">
      {/* float saca al legend del borde y lo deja dentro de la tarjeta. */}
      <legend className="float-left w-full text-lg font-semibold tracking-tight">{titulo}</legend>
      {children}
    </fieldset>
  )
}

function Horarios({ estudio, tatuador, servicio, inicio, elegir }: {
  estudio: EstudioPublico
  tatuador: string
  servicio: string
  inicio: string
  elegir: (inicio: string) => void
}) {
  const zona = estudio.zona_horaria
  const hoy = diaLocal(new Date(), zona)
  const [libres, setLibres] = useState<string[]>()
  const [tramos, setTramos] = useState(1)
  const [dia, setDia] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let vivo = true
    // Cada tramo son 20 días; se puede reservar hasta 60 días adelante.
    Promise.all(Array.from({ length: tramos }, (_, n) =>
      pedir<string[]>(`horarios?tatuador=${tatuador}&servicio=${servicio}&desde=${sumarDias(hoy, n * 20)}`)))
      .then((r) => vivo && (setLibres(r.flat()), setError('')), (e: Error) => vivo && setError(e.message))
    return () => { vivo = false }
  }, [tatuador, servicio, tramos, hoy])

  if (error) return <Aviso>{error}</Aviso>
  if (!libres) return <Cargando />
  const dias = [...new Set(libres.map((i) => diaLocal(i, zona)))]
  const actual = dias.includes(dia) ? dia : dias[0]
  const delDia = libres.filter((i) => diaLocal(i, zona) === actual)
  return (
    <div className="grid grid-cols-1 gap-4">
      {dias.length === 0 && <p>No hay horarios libres en los próximos {tramos * 20} días.</p>}
      {dias.length > 0 && (
        <>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1">
            {dias.map((d) => (
              <Opcion key={d} nombre="dia" valor={d} elegido={d === actual} elegir={() => { setDia(d); elegir('') }}>
                <span className="text-center leading-tight whitespace-nowrap">
                  <span className="text-sm">{nombreDia(d, { weekday: 'short' })}</span><br />
                  <span className="font-semibold">{nombreDia(d, { day: 'numeric', month: 'short' })}</span>
                </span>
              </Opcion>
            ))}
          </div>
          {([['Mañana', delDia.filter((i) => hora24(i, zona) < '12:00')], ['Tarde', delDia.filter((i) => hora24(i, zona) >= '12:00')]] as const)
            .filter(([, horas]) => horas.length > 0).map(([parte, horas]) => (
              <div key={parte} className="grid gap-2">
                <h3 className="text-sm font-medium text-gris">{parte}</h3>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
                  {horas.map((i) => (
                    <Opcion key={i} nombre="hora" valor={i} elegido={i === inicio} elegir={() => elegir(i)}>
                      <span className="text-sm font-medium whitespace-nowrap">{hora(i, zona)}</span>
                    </Opcion>
                  ))}
                </div>
              </div>
            ))}
        </>
      )}
      {tramos < 3 && <button type="button" className="enlace min-h-11 justify-self-start" onClick={() => setTramos(tramos + 1)}>Ver más fechas</button>}
    </div>
  )
}

const MAX_FOTOS = 4 // igual que en la función publico y en la tabla citas

/** Junta las fotos de varias elecciones: en muchos celulares solo se puede elegir una a la vez. */
function Fotos({ fotos, cambiar }: { fotos: File[]; cambiar: (fotos: File[]) => void }) {
  const [vistas, setVistas] = useState<string[]>([])
  useEffect(() => {
    const urls = fotos.map((f) => URL.createObjectURL(f))
    setVistas(urls)
    return () => urls.forEach((u) => URL.revokeObjectURL(u))
  }, [fotos])
  return (
    <div className="grid gap-3">
      <Campo etiqueta="Fotos de referencia (opcional)" ayuda={`Hasta ${MAX_FOTOS} imágenes de cómo lo quieres. JPG, PNG o WebP.`}>
        {(p) => <input {...p} type="file" multiple disabled={fotos.length >= MAX_FOTOS} accept="image/jpeg,image/png,image/webp" className="entrada"
          onChange={(ev) => {
            cambiar([...fotos, ...ev.target.files!].slice(0, MAX_FOTOS))
            ev.target.value = ''
          }} />}
      </Campo>
      {vistas.length > 0 && (
        <ul className="grid grid-cols-4 gap-2">
          {vistas.map((v, n) => (
            <li key={v} className="grid gap-1 text-center text-sm">
              <img src={v} alt={`Foto de referencia ${n + 1}`} className="aspect-square w-full rounded-lg bg-fondo object-cover" />
              <button type="button" className="enlace min-h-11" aria-label={`Quitar foto ${n + 1}`}
                onClick={() => cambiar(fotos.filter((_, i) => i !== n))}>Quitar</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Reservar() {
  const { slug } = useParams()
  const ir = useNavigate()
  const [e, setE] = useState<EstudioPublico>()
  const [fallo, setFallo] = useState('')
  const [tatuador, setTatuador] = useState('')
  const [servicio, setServicio] = useState('')
  const [inicio, setInicio] = useState('')
  const [detalles, setDetalles] = useState(false) // se abre al elegir hora y ya no se cierra, para no perder lo escrito
  const [vuelta, setVuelta] = useState(0) // cambia para recargar horarios y pedir otro Turnstile
  const [fotos, setFotos] = useState<File[]>([])
  const [token, setToken] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const avisoRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    pedir<EstudioPublico>(`estudios/${encodeURIComponent(slug!)}`).then((d) => {
      setE(d)
      document.title = `Reserva en ${d.nombre}`
      if (d.tatuadores.length === 1) setTatuador(d.tatuadores[0].id)
    }, (err: Error) => setFallo(err.message))
  }, [slug])

  if (fallo) return <main className="mx-auto max-w-lg p-4"><Aviso>{fallo}</Aviso></main>
  if (!e) return <Cargando />
  const s = e.servicios.find((x) => x.id === servicio)

  async function enviar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    if (!inicio) return setError('Elige un horario.')
    const d = new FormData(ev.currentTarget)
    setOcupado(true)
    setError('')
    try {
      for (const f of fotos) d.append('foto', await achicar(f), 'foto')
      d.set('estudio', e!.slug)
      d.set('inicio', inicio)
      d.set('turnstile', token)
      const r = await pedir<{ token: string }>('reservas', d)
      ir(`/cita/${r.token}`)
      scrollTo(0, 0)
    } catch (err) {
      setError((err as Error).message)
      setToken('')
      setInicio('')
      setVuelta(vuelta + 1)
      setOcupado(false)
      avisoRef.current?.scrollIntoView({ block: 'center' })
    }
  }

  return (
    <main className="mx-auto grid max-w-lg grid-cols-1 gap-4 px-4 pt-4 pb-6">
      <header className="relative grid gap-3 overflow-hidden rounded-2xl bg-tinta p-5 pt-32 text-white">
        <Mandala fija className="absolute -top-24 -right-16 w-56" />
        <h1 className="relative text-3xl leading-tight wrap-anywhere">{e.nombre}</h1>
        <p className="relative">Reserva tu cita. Al terminar ves cómo pagar el anticipo y subes tu comprobante. Tu horario queda apartado {e.horas_bloqueo} horas.</p>
        {e.es_demo && <p className="relative rounded-xl bg-oro p-3 text-sm font-medium text-tinta">Este es un estudio de ejemplo con datos inventados. No recibe reservas.</p>}
      </header>
      {(!e.tatuadores.length || !e.servicios.length) ? <p>Este estudio aún no abre su agenda. Vuelve pronto.</p> : (
        <form onSubmit={enviar} className="grid grid-cols-1 gap-4">
          <Seccion titulo="¿Con quién te tatúas?">
            <div className="grid grid-cols-2 gap-2">
              {e.tatuadores.map((t) => (
                <Opcion key={t.id} nombre="tatuador" valor={t.id} elegido={t.id === tatuador}
                  elegir={() => { setTatuador(t.id); setInicio('') }}>
                  <span className="grid justify-items-center gap-2 py-1 text-center font-medium wrap-anywhere"><Inicial de={t.nombre} />{t.nombre}</span>
                </Opcion>
              ))}
            </div>
          </Seccion>

          <Seccion titulo="¿Qué te vas a hacer?">
            <div className="grid gap-2">
              {e.servicios.map((x) => (
                <Opcion key={x.id} nombre="servicio" valor={x.id} elegido={x.id === servicio}
                  elegir={() => { setServicio(x.id); setInicio('') }}>
                  <span className="flex w-full items-center justify-between gap-4 py-1">
                    <span className="wrap-anywhere">
                      <span className="block font-semibold">{x.nombre}</span>
                      <span className="block text-sm text-gris group-has-checked:text-white">{duracion(x.duracion_min)}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm text-gris group-has-checked:text-white">Anticipo</span>
                      <span className="block font-semibold group-has-checked:text-oro">{dinero(x.anticipo, e.moneda)}</span>
                    </span>
                  </span>
                </Opcion>
              ))}
            </div>
          </Seccion>

          <Seccion titulo="¿Cuándo?">
            {tatuador && servicio
              ? <Horarios key={`${tatuador}${servicio}${vuelta}`} estudio={e} tatuador={tatuador} servicio={servicio} inicio={inicio}
                  elegir={(i) => { setInicio(i); if (i) setDetalles(true) }} />
              : <p className="text-gris">Elige tatuador y servicio para ver los horarios libres.</p>}
          </Seccion>

          {detalles && (
            <>
              <Seccion titulo="Tu tatuaje">
                <Campo etiqueta="Zona del cuerpo">
                  {(p) => <input {...p} name="zona" required maxLength={80} placeholder="Antebrazo" className="entrada" />}
                </Campo>
                <Campo etiqueta="Tamaño aproximado">
                  {(p) => <input {...p} name="tamano" required maxLength={80} placeholder="10 × 6 cm" className="entrada" />}
                </Campo>
                <Campo etiqueta="Tu idea">
                  {(p) => <textarea {...p} name="descripcion" required maxLength={1000} rows={4} className="entrada" />}
                </Campo>
                <Fotos fotos={fotos} cambiar={setFotos} />
              </Seccion>

              <Seccion titulo="Tus datos">
                <Campo etiqueta="Nombre">
                  {(p) => <input {...p} name="nombre" required minLength={2} maxLength={80} autoComplete="name" className="entrada" />}
                </Campo>
                <Campo etiqueta="WhatsApp" ayuda="Si tu número no es del país del estudio, incluye el código.">
                  {(p) => <input {...p} name="whatsapp" type="tel" required autoComplete="tel" className="entrada" />}
                </Campo>
                <Campo etiqueta="Correo" ayuda="Ahí te llega el link privado de tu cita.">
                  {(p) => <input {...p} name="correo" type="email" required autoComplete="email" className="entrada" />}
                </Campo>
                <p className="text-sm text-gris">
                  Tus datos y fotos son para que el estudio atienda tu cita. Las fotos se borran 90 días después.{' '}
                  <a className="enlace" href="/privacidad" target="_blank">Aviso de privacidad</a>
                </p>
              </Seccion>

              <Seccion titulo="Política de anticipo">
                <p className="rounded-xl bg-fondo p-3 whitespace-pre-wrap wrap-anywhere">{e.politica_anticipo}</p>
                <label className="flex items-start gap-3">
                  <input type="checkbox" name="politica" value="si" required className="mt-0.5 size-5 shrink-0" /> Acepto la política de anticipo
                </label>
                <label className="flex items-start gap-3">
                  <input type="checkbox" name="mayor" value="si" required className="mt-0.5 size-5 shrink-0" /> Soy mayor de 18 años
                </label>
              </Seccion>
            </>
          )}

          <div className="grid gap-4" ref={avisoRef}>
            <Aviso>{error}</Aviso>
            {detalles && !e.es_demo && <Turnstile key={vuelta} onToken={setToken} />}
          </div>
          {s && inicio && (
            <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-linea bg-white px-4 py-3 sm:rounded-t-2xl">
              <p className="text-sm">
                <span className="block font-semibold">{s.nombre}, anticipo de {dinero(s.anticipo, e.moneda)}</span>
                <span className="block text-gris first-letter:uppercase">{fechaHora(inicio, e.zona_horaria)}</span>
              </p>
              {e.es_demo
                ? <p className="text-sm">En un estudio real, aquí apartas tu horario y ves cómo pagar el anticipo.</p>
                : <button className="boton grow" disabled={ocupado || !token}>{ocupado ? 'Reservando…' : 'Reservar cita'}</button>}
            </div>
          )}
        </form>
      )}
      <footer className="flex flex-wrap gap-x-4 text-sm text-gris">
        <span>Reservas con <a className="enlace" href="/">TintaFija</a></span>
        <a className="enlace" href="/privacidad">Privacidad</a>
        <a className="enlace" href="/terminos">Términos</a>
      </footer>
    </main>
  )
}
