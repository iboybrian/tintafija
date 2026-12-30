import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Mandala } from '../componentes/Mandala'
import { EnlacesLegales, Etiqueta, Marca } from '../componentes/ui'
import { linkWhatsapp } from '../lib/formato'

/** Una cita de muestra: es esténcil punteado hasta que se aprueba el anticipo, y entonces es tinta. */
function CitaDeMuestra() {
  const [fija, setFija] = useState(false)
  return (
    <div className="relative mx-auto grid w-full max-w-md">
      <Mandala fija={fija} className="w-full" />
      <div className="relative -mt-20 grid gap-4 rounded-2xl bg-white p-5 text-tinta sm:mx-6">
        <div className="flex flex-wrap items-center justify-between gap-2" aria-live="polite">
          <p><span className="font-semibold">Sábado, 10:00 am</span><br />Mandala en el hombro</p>
          <Etiqueta estado={fija ? 'confirmada' : 'en_revision'} />
        </div>
        <button className={fija ? 'boton-linea' : 'boton'} onClick={() => setFija(!fija)}>
          {fija ? 'Volver al esténcil' : 'Aprobar comprobante'}
        </button>
        <p className="text-sm text-gris">Muestra con datos inventados. Pruébala.</p>
      </div>
    </div>
  )
}

const Captura = ({ de, alt }: { de: string; alt: string }) => (
  <img src={`/capturas/${de}.jpg`} alt={alt} width={720} height={960} loading="lazy"
    className="aspect-3/4 w-full rounded-2xl border border-linea object-cover object-top" />
)

const PASOS: { titulo: string; texto: string; muestra: ReactNode }[] = [
  {
    titulo: 'Pones tu link en la bio',
    texto: 'Tus clientes eligen tatuador, servicio y hora desde el celular, sin crear cuenta. Te cuentan la zona, el tamaño y la idea, con fotos de referencia.',
    muestra: <Captura de="reserva" alt="Página de reservas con tatuadores, servicios y horarios" />,
  },
  {
    titulo: 'El cliente envía el anticipo',
    texto: 'Ve tus métodos de pago, paga y sube su comprobante. El horario queda apartado 24 horas, o las que tú decidas.',
    muestra: <Captura de="anticipo" alt="Página de la cita con las instrucciones de pago del estudio" />,
  },
  {
    titulo: 'Tú apruebas',
    texto: 'Te llega un correo con el comprobante. Lo apruebas, o lo rechazas con un motivo para que lo corrija. Si nadie paga, el horario se libera solo.',
    muestra: <Captura de="revision" alt="Detalle de una cita en revisión, con el botón para aprobar" />,
  },
  {
    titulo: 'TintaFija le recuerda',
    texto: 'Sale un correo 48 horas antes y otro 3 horas antes. Para WhatsApp, un botón te abre el chat con el mensaje escrito.',
    muestra: (
      <div className="grid content-center sm:aspect-3/4 gap-3 rounded-2xl border border-linea bg-white p-4 text-sm">
        <p className="border-b border-linea pb-3 font-semibold">Recordatorio: tu cita en La Golondrina</p>
        <p>Hola, Lucía.</p>
        <p>Se acerca tu cita.</p>
        <p>Si no puedes llegar, avísale al estudio cuanto antes.</p>
        <span className="mt-1 w-fit rounded-md bg-oro px-3 py-2 font-semibold">Ver mi cita</span>
      </div>
    ),
  },
]

// Fotos de Unsplash, recortadas. Su licencia permite uso comercial: https://unsplash.com/license
const FOTOS = [
  { de: 'flores', estilo: 'Flores', alt: 'Peonías en blanco y negro en un antebrazo', autor: 'Eduardo Vaccari', id: 'pIltvcnqsfU' },
  { de: 'leon', estilo: 'Realismo', alt: 'León realista en un antebrazo', autor: 'Najib Kalil', id: 'sDXjyJqT_Yo' },
  { de: 'letras', estilo: 'Letras', alt: 'Frase en letra cursiva junto al codo', autor: 'Agathe Lov', id: 'JPl0GPNoeoM' },
  { de: 'calavera', estilo: 'Tradicional', alt: 'Calavera de estilo tradicional en un brazo', autor: 'Luis Villasmil', id: 'Y6TOX6LnIGs' },
  { de: 'mariposa', estilo: 'Mariposas', alt: 'Mariposa en la parte alta de la espalda', autor: 'Yan Bi', id: 'VgGLXRen1hI' },
  { de: 'rosa', estilo: 'Rosas', alt: 'Rosa de línea fina en el dorso de una mano', autor: 'Khachik Simonian', id: '8ih9K9-R7qE' },
  { de: 'coordenadas', estilo: 'Minimalista', alt: 'Coordenadas pequeñas en un antebrazo', autor: 'Cody Black', id: 'bL5j2vSSLA8' },
  { de: 'maquina', estilo: 'Línea', alt: 'Manos con guantes tatuando el contorno de un diseño', autor: 'Collins Lesulie', id: 'PWK6CeCJtJw' },
]

export function Landing() {
  return (
    <>
      <div className="overflow-hidden bg-tinta text-white">
        <div className="mx-auto max-w-6xl px-4">
          <header className="oscuro flex items-center justify-between py-4">
            <Marca />
            <Link to="/entrar" className="boton-linea min-h-11!">Entrar</Link>
          </header>
          <section className="grid items-center gap-10 pt-8 pb-14 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:pt-10 lg:pb-20">
            <div className="oscuro grid gap-6">
              <h1 className="text-5xl leading-none font-extrabold sm:text-6xl lg:text-7xl">Tu agenda se aparta con anticipo</h1>
              <p className="max-w-prose text-lg text-white/80">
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
        </div>
      </div>

      <main>
        <section className="oscuro bg-tinta text-white">
          <div className="mx-auto max-w-6xl px-4 pb-16 lg:pb-24">
            <h2 className="mb-8 text-3xl font-bold sm:text-4xl">Del primer minimalista a la manga completa</h2>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 sm:gap-x-4">
              {FOTOS.map(({ de, estilo, alt }) => (
                <li key={de} className="grid gap-2">
                  <img src={`/fotos/${de}.jpg`} alt={alt} width={560} height={700} loading="lazy" className="h-auto w-full rounded-xl" />
                  <p className="font-medium">{estilo}</p>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-sm text-white/70">
              Fotos de referencia, no son trabajos hechos con TintaFija. En Unsplash:{' '}
              {FOTOS.map(({ autor, id }, n) => (
                <span key={id}>{n > 0 && ', '}<a className="underline underline-offset-4 hover:text-white" href={`https://unsplash.com/photos/${id}`} target="_blank" rel="noreferrer">{autor}</a></span>
              ))}.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 lg:py-24">
          <h2 className="mb-10 text-3xl font-bold sm:text-4xl">De la bio a la camilla</h2>
          <ol className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {PASOS.map(({ titulo, texto, muestra }, n) => (
              <li key={titulo} className="grid content-start gap-2">
                <div className="mb-3">{muestra}</div>
                <h3 className="text-lg font-semibold">{n + 1}. {titulo}</h3>
                <p className="text-gris">{texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-white">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-[1fr_1.6fr] lg:gap-16 lg:py-24">
            <div className="grid content-start gap-4">
              <h2 className="text-3xl font-bold sm:text-4xl">Para ver tu semana completa</h2>
              <ul className="grid max-w-prose list-disc gap-2 pl-5 marker:text-oro">
                <li>Citas de cada tatuador, sin traslapes.</li>
                <li>Anticipos aprobados y porcentaje de inasistencia.</li>
                <li>Horarios, días libres y servicios con su propio anticipo.</li>
                <li>Citas a mano para quien te escribe o llega al estudio.</li>
              </ul>
            </div>
            <picture>
              <source media="(max-width: 640px)" srcSet="/capturas/agenda-celular.jpg" width={720} height={960} />
              <img src="/capturas/agenda.jpg" alt="Agenda semanal del panel con citas de ejemplo" width={1280} height={900} loading="lazy"
                className="h-auto w-full rounded-xl border border-linea" />
            </picture>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-4 py-16 lg:grid-cols-[1fr_2fr] lg:gap-16 lg:py-24">
          <h2 className="text-3xl font-bold sm:text-4xl">El anticipo nunca pasa por aquí</h2>
          <p className="max-w-prose text-lg">
            Va de tu cliente a tu cuenta, como hoy. TintaFija no lo recibe, no te cobra comisión y no guarda tarjetas. Lo
            que cambia es que cada comprobante queda junto a su cita, y ya no lo buscas entre chats.
          </p>
        </section>
      </main>

      <div className="oscuro bg-tinta text-white">
        <section className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4 py-14">
          <div className="grid gap-1">
            <h2 className="text-3xl font-bold sm:text-4xl">$17 USD al mes</h2>
            <p className="text-white/70">Un precio por estudio, con todos tus tatuadores.</p>
          </div>
          <div className="flex flex-wrap gap-3 max-sm:w-full">
            <Link to="/registro" className="boton max-sm:w-full">Crear mi estudio</Link>
            <a href={linkWhatsapp('50244647474', 'Hola, quiero saber más de TintaFija para mi estudio.')}
              target="_blank" rel="noreferrer" className="boton-linea max-sm:w-full">Escribir por WhatsApp</a>
          </div>
        </section>
        <footer className="mx-auto max-w-6xl px-4 text-sm text-white/70">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/15 py-4">
            <p>TintaFija, agenda con anticipo para estudios de tatuajes.</p>
            <EnlacesLegales className="underline underline-offset-4 hover:text-white" />
          </div>
        </footer>
      </div>
    </>
  )
}
