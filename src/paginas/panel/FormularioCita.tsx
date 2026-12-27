import { useState } from 'react'
import { Campo } from '../../componentes/ui'
import type { Tatuador } from '../../lib/tipos'

export type Cuando = { tatuador: string; fecha: string; hora: string; duracion: number }

export function CamposCuando({ valor, cambiar, tatuadores }: {
  valor: Cuando
  cambiar: (c: Cuando) => void
  tatuadores: Tatuador[]
}) {
  return (
    <>
      <Campo etiqueta="Tatuador">
        {(p) => (
          <select {...p} required className="entrada" value={valor.tatuador}
            onChange={(e) => cambiar({ ...valor, tatuador: e.target.value })}>
            <option value="">Elige uno</option>
            {tatuadores.filter((t) => t.activo || t.id === valor.tatuador).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        )}
      </Campo>
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo etiqueta="Fecha">
          {(p) => <input {...p} type="date" required className="entrada" value={valor.fecha}
            onChange={(e) => cambiar({ ...valor, fecha: e.target.value })} />}
        </Campo>
        <Campo etiqueta="Hora">
          {(p) => <input {...p} type="time" required className="entrada" value={valor.hora}
            onChange={(e) => cambiar({ ...valor, hora: e.target.value })} />}
        </Campo>
        <Campo etiqueta="Duración (minutos)">
          {(p) => <input {...p} type="number" inputMode="numeric" required min={15} max={720} step={5} className="entrada"
            value={valor.duracion || ''} onChange={(e) => cambiar({ ...valor, duracion: Number(e.target.value) })} />}
        </Campo>
      </div>
    </>
  )
}

/** Ejecuta una acción del dueño y guarda el estado de carga y el error. */
export function usarAccion() {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  async function ejecutar(accion: () => Promise<string | undefined>) {
    setOcupado(true)
    setError('')
    setError((await accion()) ?? '')
    setOcupado(false)
  }
  return { ocupado, error, ejecutar }
}
