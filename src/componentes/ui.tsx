import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Estado } from '../lib/tipos'

export function Marca() {
  return <Link to="/" className="font-letra text-3xl leading-none font-semibold text-violeta">TintaFija</Link>
}

export function Campo({ etiqueta, ayuda, children }: {
  etiqueta: string
  ayuda?: string
  children: (p: { id: string; 'aria-describedby'?: string }) => ReactNode
}) {
  const id = useId()
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="font-medium">{etiqueta}</label>
      {children({ id, 'aria-describedby': ayuda && `${id}-ayuda` })}
      {ayuda && <p id={`${id}-ayuda`} className="text-sm text-gris">{ayuda}</p>}
    </div>
  )
}

export function Aviso({ tipo = 'error', children }: { tipo?: 'error' | 'bien'; children: ReactNode }) {
  if (!children) return null
  return (
    <p role={tipo === 'error' ? 'alert' : 'status'}
      className={`border-l-4 bg-white p-3 ${tipo === 'error' ? 'border-alerta text-alerta' : 'border-jabon text-jabon'}`}>
      {children}
    </p>
  )
}

export const Cargando = () => <p role="status" className="p-6 text-center text-gris">Cargando…</p>

/** Pendiente es esténcil (línea punteada); confirmada es tinta (relleno). */
export const ESTADOS: Record<Estado, { nombre: string; clase: string }> = {
  pendiente: { nombre: 'Pendiente', clase: 'border-dashed border-violeta bg-white text-violeta' },
  en_revision: { nombre: 'En revisión', clase: 'border-carbon bg-carbon text-tinta' },
  confirmada: { nombre: 'Confirmada', clase: 'border-violeta bg-violeta text-white' },
  llego: { nombre: 'Llegó', clase: 'border-jabon bg-jabon text-white' },
  no_llego: { nombre: 'No llegó', clase: 'border-alerta bg-white text-alerta' },
  cancelada: { nombre: 'Cancelada', clase: 'border-linea bg-calco text-gris' },
  vencida: { nombre: 'Vencida', clase: 'border-linea bg-calco text-gris' },
}

export function Etiqueta({ estado }: { estado: Estado }) {
  const { nombre, clase } = ESTADOS[estado]
  return <span className={`inline-block rounded border-2 px-2 text-sm font-semibold whitespace-nowrap ${clase}`}>{nombre}</span>
}
