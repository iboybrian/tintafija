import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Estado } from '../lib/tipos'

export function Marca() {
  return (
    <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-lg font-extrabold tracking-tight">
      <svg viewBox="0 0 32 32" aria-hidden="true" className="size-5 fill-oro"><path d="M16 1c5 7 10 12 10 19a10 10 0 0 1-20 0C6 13 11 8 16 1z" /></svg>
      TintaFija
    </Link>
  )
}

export function EnlacesLegales({ className = 'enlace' }: { className?: string }) {
  return (
    <span className="inline-flex flex-wrap gap-x-4">
      {[['/privacidad', 'Aviso de privacidad'], ['/terminos', 'Términos'], ['/eliminar-cuenta', 'Eliminar mi cuenta']].map(([a, nombre]) => (
        <Link key={a} to={a} className={`inline-flex min-h-11 items-center ${className}`}>{nombre}</Link>
      ))}
    </span>
  )
}

const ICONOS = {
  agenda: 'M4 6h16v14H4zM4 10.5h16M8 3v4M16 3v4',
  mas: 'M12 5v14M5 12h14',
  clientes: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5a6 6 0 0 1 3 5.5',
  ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  salir: 'M14 4H5v16h9M10 12h11M17.5 8.5 21 12l-3.5 3.5',
  copiar: 'M9 9h11v11H9zM5 15H4V4h11v1',
  antes: 'm14.5 6-6 6 6 6',
  despues: 'm9.5 6 6 6-6 6',
}
export const Icono = ({ de }: { de: keyof typeof ICONOS }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONOS[de]} /></svg>
)

export const Inicial = ({ de }: { de: string }) => (
  <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-tinta text-lg font-bold text-oro uppercase group-has-checked:bg-white/15">
    {[...de.trim()][0]}
  </span>
)

export function Campo({ etiqueta, ayuda, children }: {
  etiqueta: string
  ayuda?: string
  children: (p: { id: string; 'aria-describedby'?: string }) => ReactNode
}) {
  const id = useId()
  return (
    <div className="grid content-start gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">{etiqueta}</label>
      {children({ id, 'aria-describedby': ayuda && `${id}-ayuda` })}
      {ayuda && <p id={`${id}-ayuda`} className="text-sm text-gris">{ayuda}</p>}
    </div>
  )
}

export function Aviso({ tipo = 'error', children }: { tipo?: 'error' | 'bien'; children: ReactNode }) {
  if (!children) return null
  return (
    <p role={tipo === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border bg-white p-3 text-sm font-medium ${tipo === 'error' ? 'border-alerta text-alerta' : 'border-jabon text-jabon'}`}>
      {children}
    </p>
  )
}

export const Cargando = () => <p role="status" className="p-6 text-center text-gris">Cargando…</p>

/** Pendiente es esténcil (línea punteada); confirmada es tinta (relleno). */
export const ESTADOS: Record<Estado, { nombre: string; clase: string }> = {
  pendiente: { nombre: 'Pendiente', clase: 'border-dashed border-tinta bg-white text-tinta' },
  en_revision: { nombre: 'En revisión', clase: 'border-oro bg-oro text-tinta' },
  confirmada: { nombre: 'Confirmada', clase: 'border-tinta bg-tinta text-white' },
  llego: { nombre: 'Llegó', clase: 'border-jabon bg-jabon text-white' },
  no_llego: { nombre: 'No llegó', clase: 'border-alerta bg-white text-alerta' },
  cancelada: { nombre: 'Cancelada', clase: 'border-linea bg-fondo text-gris' },
  vencida: { nombre: 'Vencida', clase: 'border-linea bg-fondo text-gris' },
}

export function Etiqueta({ estado }: { estado: Estado }) {
  const { nombre, clase } = ESTADOS[estado]
  return <span className={`inline-block w-fit rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${clase}`}>{nombre}</span>
}
