import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { Aviso, Campo, Cargando, Etiqueta } from '../../componentes/ui'
import { diaLocal, dinero, duracion, fechaHora, hora24, linkWhatsapp } from '../../lib/formato'
import { mensajeError, supabase } from '../../lib/supabase'
import type { Cita as TCita, Comprobante, Estudio } from '../../lib/tipos'
import { usarPanel } from './contexto'
import { CamposCuando, usarAccion, type Cuando } from './FormularioCita'

const minutos = (c: TCita) => (Date.parse(c.fin) - Date.parse(c.inicio)) / 6e4
const linkCliente = (c: TCita) => `${location.origin}/cita/${c.token}`

function mensajeWhatsapp(c: TCita, e: Estudio) {
  const cuando = fechaHora(c.inicio, e.zona_horaria)
  const saludo = `Hola, ${c.cliente_nombre}. Te escribimos de ${e.nombre}.`
  switch (c.estado) {
    case 'pendiente':
      return c.motivo_rechazo
        ? `${saludo} No pudimos aprobar tu comprobante: ${c.motivo_rechazo} Puedes subirlo de nuevo aquí: ${linkCliente(c)}`
        : `${saludo} Para confirmar tu cita del ${cuando}, sube tu comprobante de anticipo aquí: ${linkCliente(c)}`
    case 'en_revision': return `${saludo} Ya recibimos tu comprobante para la cita del ${cuando}. Te avisamos al revisarlo.`
    case 'confirmada': return `${saludo} Te recordamos tu cita: ${cuando}. ¡Te esperamos!`
    case 'vencida': return `${saludo} El horario del ${cuando} se liberó porque no recibimos el anticipo. ¿Quieres buscar otra fecha?`
    case 'cancelada': return `${saludo} Tu cita del ${cuando} fue cancelada.`
    default: return saludo
  }
}

function Archivo({ path, nombre }: { path: string; nombre: string }) {
  const [url, setUrl] = useState<string>()
  const [fallo, setFallo] = useState(false)
  useEffect(() => {
    supabase.storage.from('privado').createSignedUrl(path, 600)
      .then(({ data }) => (data ? setUrl(data.signedUrl) : setFallo(true)))
  }, [path])
  if (fallo) return <p className="text-alerta">No se pudo abrir el archivo. Recarga la página.</p>
  if (!url) return null
  return (
    <a href={url} target="_blank" rel="noreferrer" className="enlace block">
      {!path.endsWith('.pdf') && <img src={url} alt={nombre} className="mb-1 max-h-96 max-w-full rounded-md" />}
      Abrir {nombre.toLowerCase()}
    </a>
  )
}

export function Cita() {
  const { id } = useParams()
  const { estudio, tatuadores, servicios } = usarPanel()
  const [cita, setCita] = useState<(TCita & { comprobantes: Comprobante[] }) | null>()
  const [abierto, setAbierto] = useState<'rechazar' | 'mover' | 'cancelar'>()
  const [cuando, setCuando] = useState<Cuando>()
  const { ocupado, error, ejecutar } = usarAccion()

  const cargar = useCallback(async () => {
    const { data } = await supabase.from('citas').select('*, comprobantes(*)').eq('id', id)
      .order('creado_en', { referencedTable: 'comprobantes', ascending: false }).maybeSingle()
    setCita(data)
  }, [id])
  useEffect(() => { cargar() }, [cargar])

  if (cita === undefined) return <Cargando />
  if (!cita) return <Aviso>No encontramos esta cita.</Aviso>

  const accion = (funcion: string, datos: object = {}) => ejecutar(async () => {
    const { error } = await supabase.rpc(funcion, { p_cita: cita.id, ...datos })
    if (error) return mensajeError(error)
    setAbierto(undefined)
    await cargar()
  })
  const zona = estudio.zona_horaria
  const { estado } = cita
  const activa = estado === 'pendiente' || estado === 'en_revision' || estado === 'confirmada'
  const yaEmpezo = Date.parse(cita.inicio) <= Date.now()
  const esHoy = diaLocal(cita.inicio, zona) === diaLocal(new Date(), zona)

  return (
    <article className="grid items-start gap-4 lg:grid-cols-2">
      <section className="hoja grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="wrap-anywhere">{cita.cliente_nombre}</h1>
          <Etiqueta estado={estado} />
        </div>
        <p className="text-lg leading-snug font-semibold first-letter:uppercase">{fechaHora(cita.inicio, zona)} ({duracion(minutos(cita))})</p>
        <p>
          {servicios.find((s) => s.id === cita.servicio_id)?.nombre} con {tatuadores.find((t) => t.id === cita.tatuador_id)?.nombre}
        </p>
        {estado === 'pendiente' && cita.vence_en && (
          <p>El horario se libera el {fechaHora(cita.vence_en, zona)} si no llega el comprobante.</p>
        )}
        {cita.motivo_rechazo && <p>Rechazaste el último comprobante: {cita.motivo_rechazo}</p>}

        <Aviso>{error}</Aviso>
        <div className="flex flex-wrap gap-2">
          {(estado === 'en_revision' || estado === 'pendiente') && (
            <button className="boton" disabled={ocupado} onClick={() => accion('aprobar_anticipo')}>
              {estado === 'en_revision' ? 'Aprobar comprobante' : 'Marcar anticipo recibido'}
            </button>
          )}
          {estado === 'en_revision' && (
            <button className="boton-linea" disabled={ocupado} onClick={() => setAbierto('rechazar')}>Rechazar</button>
          )}
          {(estado === 'no_llego' || (estado === 'confirmada' && (yaEmpezo || esHoy))) && (
            <button className="boton" disabled={ocupado} onClick={() => accion('marcar_cita', { p_estado: 'llego' })}>Llegó</button>
          )}
          {(estado === 'llego' || estado === 'confirmada') && yaEmpezo && (
            <button className="boton-linea" disabled={ocupado} onClick={() => accion('marcar_cita', { p_estado: 'no_llego' })}>No llegó</button>
          )}
          <a className="boton-linea" target="_blank" rel="noreferrer"
            href={linkWhatsapp(cita.cliente_whatsapp, mensajeWhatsapp(cita, estudio))}>Escribir por WhatsApp</a>
          {activa && (
            <>
              <button className="boton-linea" disabled={ocupado} onClick={() => {
                setCuando({ tatuador: cita.tatuador_id, fecha: diaLocal(cita.inicio, zona), hora: hora24(cita.inicio, zona), duracion: minutos(cita) })
                setAbierto('mover')
              }}>Cambiar horario</button>
              <button className="boton-linea" disabled={ocupado} onClick={() => setAbierto('cancelar')}>Cancelar cita</button>
            </>
          )}
        </div>

        {abierto === 'rechazar' && (
          <form className="grid gap-3 border-t border-linea pt-4" onSubmit={(ev: FormEvent<HTMLFormElement>) => {
            ev.preventDefault()
            accion('rechazar_comprobante', { p_motivo: new FormData(ev.currentTarget).get('motivo') })
          }}>
            <Campo etiqueta="Motivo del rechazo" ayuda={`El cliente lo recibe por correo y tiene ${estudio.horas_bloqueo} horas para corregir.`}>
              {(p) => <textarea {...p} name="motivo" required maxLength={500} rows={3} autoFocus className="entrada" />}
            </Campo>
            <button className="boton-peligro" disabled={ocupado}>Rechazar comprobante</button>
          </form>
        )}
        {abierto === 'mover' && cuando && (
          <form className="grid gap-3 border-t border-linea pt-4" onSubmit={(ev) => {
            ev.preventDefault()
            accion('reprogramar_cita', {
              p_tatuador: cuando.tatuador, p_fecha: cuando.fecha, p_hora: cuando.hora, p_duracion: cuando.duracion,
            })
          }}>
            <CamposCuando valor={cuando} cambiar={setCuando} tatuadores={tatuadores} />
            <button className="boton" disabled={ocupado}>Guardar horario</button>
          </form>
        )}
        {abierto === 'cancelar' && (
          <div className="grid gap-3 border-t border-linea pt-4">
            <p>El horario queda libre y {cita.cliente_correo ? 'el cliente recibe un correo' : 'tú le avisas al cliente'}. No se puede deshacer.</p>
            <div className="flex flex-wrap gap-2">
              <button className="boton-peligro" disabled={ocupado} onClick={() => accion('marcar_cita', { p_estado: 'cancelada' })}>Sí, cancelar cita</button>
              <button className="boton-linea" onClick={() => setAbierto(undefined)}>Mantener cita</button>
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-4">
        <section className="hoja grid gap-3">
          <h2>Anticipo de {dinero(cita.anticipo, estudio.moneda)}</h2>
          {cita.anticipo_aprobado_en && <p>Aprobado el {fechaHora(cita.anticipo_aprobado_en, zona)}.</p>}
          {cita.comprobantes.length === 0 && !cita.anticipo_aprobado_en && <p className="text-gris">Aún no hay comprobante.</p>}
          {cita.comprobantes.map((c) => (
            <div key={c.id} className="grid gap-1">
              <p className="text-sm text-gris">
                Subido el {fechaHora(c.creado_en, zona)}
                {c.estado === 'rechazado' && `. Rechazado: ${c.motivo}`}
                {c.estado === 'reemplazado' && '. El cliente subió otro después.'}
              </p>
              {c.path ? <Archivo path={c.path} nombre="Comprobante" /> : <p className="text-gris">El archivo se borró por antigüedad.</p>}
            </div>
          ))}
        </section>
        <section className="hoja grid gap-3">
          <h2>Tatuaje y contacto</h2>
          <dl className="grid gap-2 wrap-anywhere">
            {([['Zona', cita.zona_cuerpo], ['Tamaño', cita.tamano], ['Descripción', cita.descripcion],
              ['WhatsApp', `+${cita.cliente_whatsapp}`], ['Correo', cita.cliente_correo]] as const)
              .filter(([, v]) => v).map(([t, v]) => (
                <div key={t}><dt className="text-sm text-gris">{t}</dt><dd className="whitespace-pre-wrap">{v}</dd></div>
              ))}
            <div>
              <dt className="text-sm text-gris">Link privado del cliente</dt>
              <dd><a className="enlace" href={linkCliente(cita)} target="_blank" rel="noreferrer">{linkCliente(cita)}</a></dd>
            </div>
          </dl>
          {cita.fotos.map((f, n) => <Archivo key={f} path={f} nombre={`Foto de referencia ${n + 1}`} />)}
        </section>
      </div>
    </article>
  )
}
