import { useState } from 'react'
import { Link } from 'react-router'
import { Etiqueta, Marca } from '../componentes/ui'

// TODO(dueño): define el precio y cambia este texto.
const PRECIO = '[PRECIO] al mes'

const GOLONDRINA =
  'M22 96c30-6 52-4 70 8 6-26 26-52 62-72-8 26-12 44-10 62 14-4 28-2 38 8l22 4-20 8c-6 14-20 24-38 26-10 20-34 40-70 50 12-14 20-26 24-40-14 4-34 14-56 36 2-18 10-34 24-48-16-6-32-18-46-42z'

/** Una cita de muestra: es esténcil punteado hasta que se aprueba el anticipo, y entonces es tinta. */
function CitaDeMuestra() {
  const [fija, setFija] = useState(false)
  return (
    <div className="grid gap-4 rounded-lg bg-white p-5">
      <svg viewBox="10 14 220 200" className="mx-auto w-full max-w-sm" role="img"
        aria-label={fija ? 'Golondrina rellena de tinta' : 'Golondrina en esténcil punteado'}>
        <path d={GOLONDRINA} className="fill-violeta transition-[clip-path] duration-700 ease-out"
          style={{ clipPath: fija ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)' }} />
        <path d={GOLONDRINA} fill="none" strokeWidth="2.5" strokeLinejoin="round" strokeDasharray={fija ? undefined : '5 5'} className="stroke-violeta" />
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-2" aria-live="polite">
        <p><span className="font-semibold">Sábado, 10:00 am</span><br />Golondrina en el hombro</p>
        <Etiqueta estado={fija ? 'confirmada' : 'en_revision'} />
      </div>
      <button className={fija ? 'boton-linea' : 'boton'} onClick={() => setFija(!fija)}>
        {fija ? 'Volver al esténcil' : 'Aprobar comprobante'}
      </button>
      <p className="text-sm text-gris">Muestra con datos inventados. Pruébala.</p>
    </div>
  )
}

const PASOS = [
  ['Pones tu link en la bio', 'Tus clientes eligen tatuador, servicio y hora desde el celular, sin crear cuenta. Te cuentan la zona, el tamaño y la idea, con foto.'],
  ['El cliente envía el anticipo', 'Ve tus datos de transferencia o tu link de pago y sube su comprobante. El horario queda apartado 24 horas, o las que tú decidas.'],
  ['Tú apruebas', 'Te llega un correo con el comprobante. Lo apruebas, o lo rechazas con un motivo para que lo corrija. Si nadie paga, el horario se libera solo.'],
  ['TintaFija le recuerda', 'Sale un correo 48 horas antes y otro 3 horas antes. Para WhatsApp, un botón te abre el chat con el mensaje escrito.'],
]

export function Landing() {
  return (
    <div className="mx-auto max-w-6xl px-4">
      <header className="flex items-center justify-between py-4">
        <Marca />
        <Link to="/entrar" className="enlace flex min-h-11 items-center">Entrar</Link>
      </header>
      <main>
        <section className="grid items-center gap-8 py-8 lg:grid-cols-[1.2fr_1fr] lg:gap-16 lg:py-16">
          <div className="grid gap-6">
            <h1 className="font-letra text-6xl leading-[0.95] sm:text-7xl lg:text-8xl">Tu agenda se aparta con anticipo</h1>
            <p className="max-w-prose text-lg">
              TintaFija es un link de reservas para estudios de tatuajes de 1 a 5 tatuadores. El cliente elige horario,
              paga el anticipo directo a tu cuenta y sube su comprobante. Tú decides si la cita queda fija.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/registro" className="boton">Crear mi estudio</Link>
              <Link to="/estudio-demo" className="boton-linea">Ver un estudio de ejemplo</Link>
            </div>
          </div>
          <CitaDeMuestra />
        </section>

        <section className="py-12">
          <h2 className="mb-8 font-letra text-4xl sm:text-5xl">De la bio a la camilla</h2>
          <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {PASOS.map(([titulo, texto], n) => (
              <li key={titulo} className="grid content-start gap-2 border-t-4 border-violeta pt-3">
                <h3 className="text-lg font-semibold">{n + 1}. {titulo}</h3>
                <p>{texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-8 py-12 lg:grid-cols-2 lg:gap-16">
          <div className="grid content-start gap-3">
            <h2 className="font-letra text-4xl sm:text-5xl">El dinero nunca pasa por aquí</h2>
            <p className="max-w-prose">
              TintaFija no cobra, no recibe y no guarda dinero ni tarjetas. El anticipo va de tu cliente a tu cuenta, como
              hoy. Lo que cambia es que cada comprobante queda junto a su cita, y ya no lo buscas entre chats.
            </p>
          </div>
          <div className="grid content-start gap-3">
            <h2 className="font-letra text-4xl sm:text-5xl">Para ver tu semana completa</h2>
            <ul className="grid max-w-prose list-disc gap-2 pl-5 marker:text-violeta">
              <li>Citas de cada tatuador, sin traslapes.</li>
              <li>Anticipos aprobados y porcentaje de inasistencia.</li>
              <li>Horarios, días libres y servicios con su propio anticipo.</li>
              <li>Citas a mano para quien te escribe o llega al estudio.</li>
            </ul>
          </div>
        </section>

        <section className="my-12 grid items-center gap-6 rounded-lg bg-violeta p-6 text-white sm:grid-cols-[1fr_auto] sm:p-10">
          <div className="grid gap-2">
            <h2 className="font-letra text-4xl sm:text-5xl">{PRECIO}</h2>
            <p>Precio por definir.</p>
          </div>
          <Link to="/registro" className="inline-flex min-h-11 items-center justify-center rounded-md bg-white px-5 py-2 font-semibold text-violeta hover:bg-calco focus-visible:outline-white">
            Crear mi estudio
          </Link>
        </section>
      </main>
      <footer className="border-t border-linea py-6 text-sm text-gris">TintaFija, agenda con anticipo para estudios de tatuajes.</footer>
    </div>
  )
}
