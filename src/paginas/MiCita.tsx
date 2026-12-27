import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Aviso, Cargando, Etiqueta } from '../componentes/ui'
import { dinero, fechaHora, linkWhatsapp } from '../lib/formato'
import { pedir, type CitaPublica } from '../lib/publico'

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
    <main className="mx-auto grid max-w-lg gap-6 px-4 pt-8 pb-16">
      <header className="grid gap-2">
        <h1 className="font-letra text-5xl leading-none wrap-anywhere">{e.nombre}</h1>
        <p className="wrap-anywhere">Cita de {c.cliente_nombre}</p>
      </header>
      <section className="hoja grid gap-3">
        <div><Etiqueta estado={estado} /></div>
        <p className="text-lg font-semibold first-letter:uppercase">{cuando}</p>
        <p>{c.servicios.nombre} con {c.tatuadores.nombre}</p>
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
                <div className="rounded-md bg-carbon p-3">
                  <p className="font-semibold">El estudio no aprobó tu comprobante</p>
                  <p className="whitespace-pre-wrap wrap-anywhere">{c.motivo_rechazo}</p>
                </div>
              )}
              <p className="whitespace-pre-wrap wrap-anywhere">{e.instrucciones_pago || 'Escríbele al estudio por WhatsApp para saber cómo pagar.'}</p>
              {e.link_pago && <a className="boton-linea" href={e.link_pago} target="_blank" rel="noreferrer">Abrir link de pago del estudio</a>}
              <p className="text-sm text-gris">El pago va directo al estudio. TintaFija no cobra ni guarda tu dinero.</p>
            </>
          )}
        </section>
      )}
      <a className="boton-linea" target="_blank" rel="noreferrer"
        href={linkWhatsapp(e.whatsapp, `Hola, soy ${c.cliente_nombre}. Te escribo por mi cita del ${cuando}.`)}>
        Escribir al estudio por WhatsApp
      </a>
    </main>
  )
}
