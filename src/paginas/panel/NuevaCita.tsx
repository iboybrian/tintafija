import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Aviso, Campo } from '../../componentes/ui'
import { diaLocal, dinero } from '../../lib/formato'
import { mensajeError, supabase } from '../../lib/supabase'
import { usarPanel } from './contexto'
import { CamposCuando, usarAccion, type Cuando } from './FormularioCita'

export function NuevaCita() {
  const { estudio, tatuadores, servicios } = usarPanel()
  const ir = useNavigate()
  const { ocupado, error, ejecutar } = usarAccion()
  const [servicio, setServicio] = useState('')
  const [cuando, setCuando] = useState<Cuando>({
    tatuador: tatuadores.filter((t) => t.activo).length === 1 ? tatuadores.find((t) => t.activo)!.id : '',
    fecha: diaLocal(new Date(), estudio.zona_horaria), hora: '', duracion: 60,
  })
  const elegido = servicios.find((s) => s.id === servicio)

  function crear(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    const d = new FormData(ev.currentTarget)
    ejecutar(async () => {
      const { data, error } = await supabase.rpc('crear_cita_manual', {
        p_tatuador: cuando.tatuador, p_servicio: servicio, p_fecha: cuando.fecha, p_hora: cuando.hora,
        p_duracion: cuando.duracion, p_nombre: d.get('nombre'), p_whatsapp: d.get('whatsapp'),
        p_correo: d.get('correo'), p_descripcion: d.get('descripcion'), p_pedir_anticipo: d.has('anticipo'),
      })
      if (error) return mensajeError(error)
      ir(`/panel/cita/${data}`)
    })
  }

  return (
    <form onSubmit={crear} className="hoja grid max-w-2xl gap-4">
      <h1>Nueva cita</h1>
      <Campo etiqueta="Servicio">
        {(p) => (
          <select {...p} required className="entrada" value={servicio} onChange={(e) => {
            setServicio(e.target.value)
            const s = servicios.find((x) => x.id === e.target.value)
            if (s) setCuando({ ...cuando, duracion: s.duracion_min })
          }}>
            <option value="">Elige uno</option>
            {servicios.filter((s) => s.activo).map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select>
        )}
      </Campo>
      <CamposCuando valor={cuando} cambiar={setCuando} tatuadores={tatuadores} />
      <Campo etiqueta="Nombre del cliente">
        {(p) => <input {...p} name="nombre" required minLength={2} maxLength={80} className="entrada" />}
      </Campo>
      <Campo etiqueta="WhatsApp del cliente">
        {(p) => <input {...p} name="whatsapp" type="tel" required className="entrada" />}
      </Campo>
      <Campo etiqueta="Correo del cliente (opcional)" ayuda="Sin correo no le llegan recordatorios automáticos.">
        {(p) => <input {...p} name="correo" type="email" className="entrada" />}
      </Campo>
      <Campo etiqueta="Detalles del tatuaje (opcional)">
        {(p) => <textarea {...p} name="descripcion" maxLength={1000} rows={3} className="entrada" />}
      </Campo>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="anticipo" className="mt-1 size-5 accent-violeta" />
        <span>
          Pedir anticipo{elegido && ` de ${dinero(elegido.anticipo, estudio.moneda)}`}
          <span className="block text-sm text-gris">
            Queda pendiente {estudio.horas_bloqueo} horas. Sin esta opción, la cita queda confirmada.
          </span>
        </span>
      </label>
      <Aviso>{error}</Aviso>
      <button className="boton" disabled={ocupado}>Crear cita</button>
    </form>
  )
}
