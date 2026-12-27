import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Aviso, Campo, Cargando } from '../componentes/ui'
import { CONTACTO, RESPONSABLE } from '../lib/legal'
import { mensajeError, supabase } from '../lib/supabase'
import { Documento } from './Legal'

/** Google Play exige que esta página funcione también fuera de la app. */
export default function EliminarCuenta() {
  const [correo, setCorreo] = useState<string | null>()
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [lista, setLista] = useState(false)
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setCorreo(data.session?.user.email ?? null)) }, [])

  async function eliminar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    setOcupado(true)
    setError('')
    const { error } = await supabase.functions.invoke('cuenta', { method: 'POST' })
    setOcupado(false)
    if (error) return setError(mensajeError(error))
    setLista(true)
    await supabase.auth.signOut({ scope: 'local' })
  }

  if (lista) {
    return (
      <Documento titulo="Tu cuenta se eliminó">
        <p role="status">Borramos tu cuenta, tu estudio, sus citas y sus archivos.</p>
        <Link className="enlace" to="/">Ir al inicio</Link>
      </Documento>
    )
  }
  return (
    <Documento titulo="Eliminar mi cuenta de TintaFija">
      <p>Aquí puedes eliminar tu cuenta de TintaFija, servicio de {RESPONSABLE}, desde la app o desde cualquier navegador.</p>
      <h2>Qué se borra</h2>
      <ul>
        <li>Tu correo y tu contraseña.</li>
        <li>Tu estudio, su página de reservas, tatuadores, horarios y servicios.</li>
        <li>Todas las citas, con los datos de tus clientes, sus fotos y sus comprobantes.</li>
      </ul>
      <p>
        El borrado es inmediato y no se puede deshacer. Los registros técnicos y las copias de seguridad de nuestros
        proveedores pueden conservar datos por un tiempo limitado.
      </p>

      <section className="hoja mt-2 grid gap-4">
        {correo === undefined && <Cargando />}
        {correo === null && (
          <>
            <h2 className="mt-0!">Entra para confirmar que es tuya</h2>
            <p>Después de entrar vuelves a esta página para eliminarla.</p>
            <Link className="boton" to="/entrar" state={{ volver: '/eliminar-cuenta' }}>Entrar a mi cuenta</Link>
          </>
        )}
        {correo && (
          <form onSubmit={eliminar} className="grid gap-4">
            <p>Vas a eliminar la cuenta <strong>{correo}</strong>.</p>
            <p>A tus clientes no les llega ningún aviso. Si tienes citas próximas, cancélalas antes en tu agenda para que reciban un correo.</p>
            <Campo etiqueta="Escribe ELIMINAR para confirmar">
              {(p) => <input {...p} required pattern="\s*[Ee][Ll][Ii][Mm][Ii][Nn][Aa][Rr]\s*" title="Escribe ELIMINAR" autoComplete="off" autoCapitalize="characters" className="entrada" />}
            </Campo>
            <Aviso>{error}</Aviso>
            <button className="boton-peligro" disabled={ocupado}>{ocupado ? 'Eliminando…' : 'Eliminar mi cuenta y mis datos'}</button>
            <Link className="enlace" to="/panel">Volver a mi agenda</Link>
          </form>
        )}
      </section>

      <h2>Si no puedes entrar</h2>
      <p>Escribe a {CONTACTO} desde el correo de tu cuenta y pide eliminarla. Si solo reservaste una cita, no tienes cuenta: pide al mismo correo que borremos tus datos, o pídeselo al estudio.</p>
    </Documento>
  )
}
