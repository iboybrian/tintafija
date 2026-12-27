import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, Outlet } from 'react-router'
import { Aviso, Cargando, Marca } from '../../componentes/ui'
import { mensajeError, supabase } from '../../lib/supabase'
import type { Estudio, Servicio, Tatuador } from '../../lib/tipos'
import { Agenda } from './Agenda'
import { Cita } from './Cita'
import { Configuracion } from './Configuracion'
import type { Contexto } from './contexto'
import { CrearEstudio } from './CrearEstudio'
import { NuevaCita } from './NuevaCita'

function LinkReservas({ estudio }: { estudio: Estudio }) {
  const [copiado, setCopiado] = useState(false)
  const link = `${location.origin}/${estudio.slug}`
  return (
    <p className="flex flex-wrap items-center gap-x-4">
      <a className="enlace wrap-anywhere" href={link} target="_blank" rel="noreferrer">{link.replace(/^https?:\/\//, '')}</a>
      <button className="enlace min-h-11" onClick={() => navigator.clipboard.writeText(link).then(() => setCopiado(true))}>
        {copiado ? 'Link copiado' : 'Copiar link'}
      </button>
    </p>
  )
}

export default function Panel() {
  const [sesion, setSesion] = useState<Session | null>()
  const [datos, setDatos] = useState<{ estudio: Estudio | null; tatuadores: Tatuador[]; servicios: Servicio[] }>()
  const [error, setError] = useState('')
  const usuario = sesion?.user.id

  useEffect(() => supabase.auth.onAuthStateChange((_, s) => setSesion(s)).data.subscription.unsubscribe, [])

  const recargar = useCallback(async () => {
    const [e, t, s] = await Promise.all([
      supabase.from('estudios').select().maybeSingle(),
      supabase.from('tatuadores').select().order('creado_en'),
      supabase.from('servicios').select().order('creado_en'),
    ])
    const fallo = e.error ?? t.error ?? s.error
    if (fallo) return setError(mensajeError(fallo))
    setError('')
    setDatos({ estudio: e.data, tatuadores: t.data!, servicios: s.data! })
  }, [])
  useEffect(() => { if (usuario) recargar() }, [usuario, recargar])

  if (sesion === null) return <Navigate to="/entrar" replace />
  const estudio = datos?.estudio
  const falta = datos && (!datos.tatuadores.some((t) => t.activo) || !datos.servicios.some((s) => s.activo) || !estudio?.instrucciones_pago)
  const pestana = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-11 items-center border-b-4 font-semibold ${isActive ? 'border-violeta text-violeta' : 'border-transparent'}`

  return (
    <div className="mx-auto grid max-w-6xl gap-5 px-4 pt-4 pb-12">
      <header className="flex items-center justify-between">
        <Marca />
        <button className="enlace min-h-11" onClick={() => supabase.auth.signOut()}>Salir</button>
      </header>
      <Aviso>{error}</Aviso>
      {!error && !datos && <Cargando />}
      {datos && !estudio && <CrearEstudio alCrear={recargar} />}
      {estudio && (
        <>
          <div>
            <p className="font-letra text-4xl leading-tight font-semibold wrap-anywhere">{estudio.nombre}</p>
            <LinkReservas estudio={estudio} />
          </div>
          <nav className="flex gap-6 border-b border-linea">
            <NavLink to="/panel" end className={pestana}>Agenda</NavLink>
            <NavLink to="/panel/nueva" className={pestana}>Nueva cita</NavLink>
            <NavLink to="/panel/configuracion" className={pestana}>Configuración</NavLink>
          </nav>
          <Routes>
            <Route element={<Outlet context={{ ...datos, estudio, recargar } satisfies Contexto} />}>
              <Route index element={
                <>
                  {falta && (
                    <p className="hoja">
                      Para recibir reservas te falta agregar tatuadores con horario, servicios o instrucciones de pago.{' '}
                      <Link className="enlace" to="/panel/configuracion">Completar configuración</Link>
                    </p>
                  )}
                  <Agenda />
                </>
              } />
              <Route path="nueva" element={<NuevaCita />} />
              <Route path="cita/:id" element={<Cita />} />
              <Route path="configuracion" element={<Configuracion />} />
            </Route>
          </Routes>
        </>
      )}
    </div>
  )
}
