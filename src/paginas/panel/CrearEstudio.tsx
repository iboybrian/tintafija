import { useState, type FormEvent } from 'react'
import { Aviso, Campo, EnlacesLegales } from '../../componentes/ui'
import { mensajeError, supabase } from '../../lib/supabase'
import { Clave } from '../Cuenta'

export const aSlug = (nombre: string) =>
  nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '')

export function CrearEstudio({ alCrear }: { alCrear: () => void }) {
  const [nombre, setNombre] = useState('')
  const [slug, setSlug] = useState<string>()
  const [error, setError] = useState('')
  const direccion = slug ?? aSlug(nombre)

  async function crear(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    const datos = new FormData(ev.currentTarget)
    const whatsapp = String(datos.get('whatsapp'))
    // Va antes que el estudio: al confirmar el correo la cuenta queda sin contraseña. same_password: ya se guardó en otro intento.
    const clave = await supabase.auth.updateUser({ password: String(datos.get('clave')) })
    if (clave.error && clave.error.code !== 'same_password') return setError(mensajeError(clave.error))
    const { error } = await supabase.from('estudios').insert({ nombre: nombre.trim(), slug: direccion, whatsapp })
    if (error) setError(mensajeError(error))
    else alCrear()
  }

  return (
    <form onSubmit={crear} className="hoja mx-auto grid max-w-md gap-4">
      <h1>Crea tu estudio</h1>
      <Campo etiqueta="Nombre del estudio">
        {(p) => <input {...p} required minLength={2} maxLength={80} value={nombre} className="entrada"
          onChange={(e) => setNombre(e.target.value)} />}
      </Campo>
      <Campo etiqueta="Dirección de tu página" ayuda={`Tu link será ${location.host}/${direccion || 'tu-estudio'}`}>
        {(p) => <input {...p} required minLength={3} maxLength={40} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={direccion}
          title="Solo minúsculas, números y guiones" className="entrada" autoCapitalize="none"
          onChange={(e) => setSlug(e.target.value.toLowerCase())} />}
      </Campo>
      <Campo etiqueta="WhatsApp del estudio" ayuda="Si no es de Guatemala, incluye el código de país.">
        {(p) => <input {...p} name="whatsapp" type="tel" required className="entrada" />}
      </Campo>
      <Clave nueva />
      <Aviso>{error}</Aviso>
      <button className="boton">Crear estudio</button>
      <EnlacesLegales className="enlace text-sm" />
    </form>
  )
}
