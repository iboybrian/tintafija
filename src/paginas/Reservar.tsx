import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Turnstile } from '../componentes/Turnstile'
import { Aviso, Campo, Cargando } from '../componentes/ui'
import { diaLocal, dinero, duracion, fechaHora, hora, nombreDia, sumarDias } from '../lib/formato'
import { achicar, pedir, type EstudioPublico } from '../lib/publico'

function Opcion({ nombre, valor, elegido, elegir, children }: {
  nombre: string
  valor: string
  elegido: boolean
  elegir: () => void
  children: ReactNode
}) {
  return (
    <label className="relative flex min-h-11 cursor-pointer items-center justify-center rounded-md border-2 border-dashed border-violeta bg-white px-3 py-2 text-violeta has-checked:border-solid has-checked:bg-violeta has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-violeta">
      <input type="radio" name={nombre} value={valor} checked={elegido} onChange={elegir} className="sr-only" />
      {children}
    </label>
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
  return (
    <div className="grid grid-cols-1 gap-4">
      {dias.length === 0 && <p>No hay horarios libres en los próximos {tramos * 20} días.</p>}
      {dias.length > 0 && (
        <>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1">
            {dias.map((d) => (
              <Opcion key={d} nombre="dia" valor={d} elegido={d === actual} elegir={() => { setDia(d); elegir('') }}>
                <span className="text-center leading-tight whitespace-nowrap">
                  {nombreDia(d, { weekday: 'short' })}<br />
                  <span className="font-semibold">{nombreDia(d, { day: 'numeric', month: 'short' })}</span>
                </span>
              </Opcion>
            ))}
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-2">
            {libres.filter((i) => diaLocal(i, zona) === actual).map((i) => (
              <Opcion key={i} nombre="hora" valor={i} elegido={i === inicio} elegir={() => elegir(i)}>
                <span className="whitespace-nowrap">{hora(i, zona)}</span>
              </Opcion>
            ))}
          </div>
        </>
      )}
      {tramos < 3 && <button type="button" className="enlace min-h-11 justify-self-start" onClick={() => setTramos(tramos + 1)}>Ver más fechas</button>}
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
  const [vuelta, setVuelta] = useState(0) // cambia para recargar horarios y pedir otro Turnstile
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
      const foto = d.get('foto') as File
      d.delete('foto')
      if (foto.size) d.set('foto', await achicar(foto), 'foto')
      d.set('estudio', e!.slug)
      d.set('inicio', inicio)
      d.set('turnstile', token)
      const r = await pedir<{ token: string }>('reservas', d)
      ir(`/cita/${r.token}`)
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
    <main className="mx-auto grid max-w-lg gap-8 px-4 pt-8 pb-16">
      <header className="grid gap-2">
        <h1 className="font-letra text-5xl leading-none wrap-anywhere">{e.nombre}</h1>
        <p>Reserva tu cita. Tu horario queda apartado {e.horas_bloqueo} horas mientras envías el anticipo.</p>
        {e.es_demo && <p className="rounded-md bg-carbon p-3 font-medium">Este es un estudio de ejemplo con datos inventados. No recibe reservas.</p>}
      </header>
      {(!e.tatuadores.length || !e.servicios.length) ? <p>Este estudio aún no abre su agenda. Vuelve pronto.</p> : (
        <form onSubmit={enviar} className="grid gap-8">
          <fieldset className="grid gap-3">
            <legend className="mb-3 text-lg font-semibold">¿Con quién te tatúas?</legend>
            <div className="grid grid-cols-2 gap-2">
              {e.tatuadores.map((t) => (
                <Opcion key={t.id} nombre="tatuador" valor={t.id} elegido={t.id === tatuador}
                  elegir={() => { setTatuador(t.id); setInicio('') }}>
                  <span className="wrap-anywhere">{t.nombre}</span>
                </Opcion>
              ))}
            </div>
          </fieldset>

          <fieldset className="grid gap-3">
            <legend className="mb-3 text-lg font-semibold">¿Qué te vas a hacer?</legend>
            <div className="grid gap-2">
              {e.servicios.map((x) => (
                <Opcion key={x.id} nombre="servicio" valor={x.id} elegido={x.id === servicio}
                  elegir={() => { setServicio(x.id); setInicio('') }}>
                  <span className="flex w-full flex-wrap justify-between gap-x-4">
                    <span className="font-semibold wrap-anywhere">{x.nombre}</span>
                    <span>{duracion(x.duracion_min)}, anticipo {dinero(x.anticipo, e.moneda)}</span>
                  </span>
                </Opcion>
              ))}
            </div>
          </fieldset>

          <fieldset className="grid min-w-0 gap-3">
            <legend className="mb-3 text-lg font-semibold">¿Cuándo?</legend>
            {tatuador && servicio
              ? <Horarios key={`${tatuador}${servicio}${vuelta}`} estudio={e} tatuador={tatuador} servicio={servicio} inicio={inicio} elegir={setInicio} />
              : <p className="text-gris">Elige tatuador y servicio para ver los horarios libres.</p>}
          </fieldset>

          <fieldset className="grid gap-4">
            <legend className="mb-3 text-lg font-semibold">Tu tatuaje</legend>
            <Campo etiqueta="Zona del cuerpo">
              {(p) => <input {...p} name="zona" required maxLength={80} placeholder="Antebrazo" className="entrada" />}
            </Campo>
            <Campo etiqueta="Tamaño aproximado">
              {(p) => <input {...p} name="tamano" required maxLength={80} placeholder="10 × 6 cm" className="entrada" />}
            </Campo>
            <Campo etiqueta="Tu idea">
              {(p) => <textarea {...p} name="descripcion" required maxLength={1000} rows={4} className="entrada" />}
            </Campo>
            <Campo etiqueta="Foto de referencia (opcional)" ayuda="JPG, PNG o WebP.">
              {(p) => <input {...p} name="foto" type="file" accept="image/jpeg,image/png,image/webp" className="entrada" />}
            </Campo>
          </fieldset>

          <fieldset className="grid gap-4">
            <legend className="mb-3 text-lg font-semibold">Tus datos</legend>
            <Campo etiqueta="Nombre">
              {(p) => <input {...p} name="nombre" required minLength={2} maxLength={80} autoComplete="name" className="entrada" />}
            </Campo>
            <Campo etiqueta="WhatsApp" ayuda="Si tu número no es del país del estudio, incluye el código.">
              {(p) => <input {...p} name="whatsapp" type="tel" required autoComplete="tel" className="entrada" />}
            </Campo>
            <Campo etiqueta="Correo" ayuda="Ahí te llega el link privado de tu cita.">
              {(p) => <input {...p} name="correo" type="email" required autoComplete="email" className="entrada" />}
            </Campo>
            <p className="text-sm text-gris">Tus datos y fotos solo los ve el estudio. Las fotos se borran 90 días después de la cita.</p>
          </fieldset>

          <fieldset className="grid gap-4">
            <legend className="mb-3 text-lg font-semibold">Política de anticipo</legend>
            <p className="border-l-4 border-violeta pl-3 whitespace-pre-wrap wrap-anywhere">{e.politica_anticipo}</p>
            <label className="flex items-start gap-3">
              <input type="checkbox" name="politica" value="si" required className="mt-0.5 size-5 shrink-0 accent-violeta" /> Acepto la política de anticipo
            </label>
            <label className="flex items-start gap-3">
              <input type="checkbox" name="mayor" value="si" required className="mt-0.5 size-5 shrink-0 accent-violeta" /> Soy mayor de 18 años
            </label>
          </fieldset>

          <div className="grid gap-4" ref={avisoRef}>
            {s && inicio && (
              <p className="hoja font-medium">
                {s.nombre}, {fechaHora(inicio, e.zona_horaria)}, con anticipo de {dinero(s.anticipo, e.moneda)}
              </p>
            )}
            <Aviso>{error}</Aviso>
            {e.es_demo ? <p>En un estudio real, aquí apartas tu horario y ves cómo pagar el anticipo.</p> : (
              <>
                <Turnstile key={vuelta} onToken={setToken} />
                <button className="boton" disabled={ocupado || !token}>{ocupado ? 'Reservando…' : 'Reservar cita'}</button>
              </>
            )}
          </div>
        </form>
      )}
      <footer className="text-sm text-gris">Reservas con <a className="enlace" href="/">TintaFija</a></footer>
    </main>
  )
}
