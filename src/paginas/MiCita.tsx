import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { Turnstile } from '../componentes/Turnstile'
import { Aviso, Campo, Cargando, Etiqueta, Icono } from '../componentes/ui'
import { dinero, fechaHora, linkWhatsapp } from '../lib/formato'
import { achicar, pedir, type CitaPublica } from '../lib/publico'
import type { MetodoPago } from '../lib/tipos'

function Metodo({ m }: { m: MetodoPago }) {
  const [copiado, setCopiado] = useState(false)
  return (
    <li className="grid gap-2 rounded-xl bg-fondo p-3 wrap-anywhere">
      <p className="font-semibold">{m.nombre}</p>
      {m.cuenta && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-lg font-semibold">{m.cuenta}</span>
          <button type="button" className="boton-linea" aria-label={`Copiar ${m.cuenta}`}
            onClick={() => navigator.clipboard.writeText(m.cuenta!).then(() => setCopiado(true))}>
            <Icono de="copiar" /><span aria-live="polite">{copiado ? 'Copiado' : 'Copiar'}</span>
          </button>
        </div>
      )}
      {m.titular && <p>A nombre de {m.titular}</p>}
      {m.detalle && <p>{m.detalle}</p>}
      {m.link && <a className="boton-linea" href={m.link} target="_blank" rel="noreferrer">Abrir link de pago</a>}
    </li>
  )
}

function Subir({ token, otro, alSubir }: { token: string; otro: boolean; alSubir: () => Promise<void> }) {
  const [captcha, setCaptcha] = useState('')
  const [intento, setIntento] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')

  async function enviar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    const form = ev.currentTarget
    const archivo = new FormData(form).get('archivo') as File
    setOcupado(true)
    setError('')
    try {
      const d = new FormData()
      d.set('archivo', await achicar(archivo), 'comprobante')
      d.set('turnstile', captcha)
      await pedir(`citas/${token}/comprobante`, d)
      form.reset()
      await alSubir()
    } catch (e) {
      setError((e as Error).message)
    }
    setCaptcha('')
    setIntento((n) => n + 1)
    setOcupado(false)
  }
  return (
    <form onSubmit={enviar} className="grid gap-4">
      <Campo etiqueta={otro ? 'Subir otro comprobante' : 'Tu comprobante'} ayuda="Foto, captura de pantalla o PDF de hasta 8 MB.">
        {(p) => <input {...p} name="archivo" type="file" required accept="image/jpeg,image/png,image/webp,application/pdf" className="entrada" />}
      </Campo>
      <Turnstile key={intento} onToken={setCaptcha} />
      <Aviso>{error}</Aviso>
      <button className="boton" disabled={ocupado || !captcha}>{ocupado ? 'Subiendo…' : 'Subir comprobante'}</button>
    </form>
  )
}

export function MiCita() {
  const { token } = useParams()
  const [c, setC] = useState<CitaPublica>()
  const [fallo, setFallo] = useState('')
  const cargar = useCallback(() => pedir<CitaPublica>(`citas/${token}`).then(setC, (e: Error) => setFallo(e.message)), [token])
  useEffect(() => { cargar() }, [cargar])

  if (fallo) return <main className="mx-auto max-w-lg p-4"><Aviso>{fallo}</Aviso></main>
  if (!c) return <Cargando />
  const e = c.estudios
  const cuando = fechaHora(c.inicio, e.zona_horaria)
  const vencida = c.estado === 'vencida' || (c.estado === 'pendiente' && Date.parse(c.vence_en!) <= Date.now())
  const estado = vencida ? 'vencida' : c.estado

  return (
    <main className="mx-auto grid max-w-lg gap-4 px-4 pt-6 pb-16">
      <header className="grid gap-2">
        <h1 className="text-3xl leading-tight wrap-anywhere">{e.nombre}</h1>
        <p className="text-gris wrap-anywhere">Cita de {c.cliente_nombre}</p>
      </header>
      <section className="hoja grid gap-3">
        <div><Etiqueta estado={estado} /></div>
        <p className="text-2xl leading-tight font-bold tracking-tight first-letter:uppercase">{cuando}</p>
        <p className="font-medium">{c.servicios.nombre} con {c.tatuadores.nombre}</p>
        {estado === 'pendiente' && <p>Envía el anticipo y sube tu comprobante antes del {fechaHora(c.vence_en!, e.zona_horaria)}. Si no, el horario se libera.</p>}
        {estado === 'en_revision' && <p>Recibimos tu comprobante. Tu horario sigue apartado y te avisamos por correo cuando el estudio lo revise.</p>}
        {estado === 'confirmada' && <p>Tu cita está confirmada. Te enviamos recordatorios por correo si diste uno.</p>}
        {estado === 'vencida' && <p>No recibimos el comprobante a tiempo y el horario se liberó. <Link className="enlace" to={`/${e.slug}`}>Hacer otra reserva</Link></p>}
        {estado === 'cancelada' && <p>El estudio canceló esta cita.</p>}
      </section>

      {(estado === 'pendiente' || estado === 'en_revision') && (
        <section className="hoja grid gap-4">
          <h2>Anticipo de {dinero(c.anticipo, e.moneda)}</h2>
          {estado === 'pendiente' && (
            <>
              {c.motivo_rechazo && (
                <div className="rounded-xl bg-oro p-3">
                  <p className="font-semibold">El estudio no aprobó tu comprobante</p>
                  <p className="whitespace-pre-wrap wrap-anywhere">{c.motivo_rechazo}</p>
                </div>
              )}
              <h3 className="font-semibold">1. Paga {dinero(c.anticipo, e.moneda)}{e.metodos_pago.length > 1 && ' con el método que prefieras'}</h3>
              {e.metodos_pago.length > 0 && <ul className="grid gap-2">{e.metodos_pago.map((m) => <Metodo key={m.id} m={m} />)}</ul>}
              {(e.instrucciones_pago || !e.metodos_pago.length) && (
                <p className="rounded-xl bg-fondo p-3 font-medium whitespace-pre-wrap wrap-anywhere">{e.instrucciones_pago || 'Escríbele al estudio por WhatsApp para saber cómo pagar.'}</p>
              )}
              <p className="text-sm text-gris">El pago va directo al estudio. TintaFija no cobra ni guarda tu dinero.</p>
              <h3 className="border-t border-linea pt-4 font-semibold">2. Sube tu comprobante</h3>
            </>
          )}
          <Subir token={token!} otro={estado === 'en_revision'} alSubir={cargar} />
        </section>
      )}
      <a className="boton-linea" target="_blank" rel="noreferrer"
        href={linkWhatsapp(e.whatsapp, `Hola, soy ${c.cliente_nombre}. Te escribo por mi cita del ${cuando}.`)}>
        Escribir al estudio por WhatsApp
      </a>
      <footer className="flex gap-x-4 text-sm">
        <Link className="enlace" to="/privacidad">Privacidad</Link>
        <Link className="enlace" to="/terminos">Términos</Link>
      </footer>
    </main>
  )
}
