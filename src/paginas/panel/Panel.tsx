import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, Outlet } from 'react-router'
import { Aviso, Cargando, Icono, Marca } from '../../componentes/ui'
import { mensajeError, supabase } from '../../lib/supabase'
import type { Estudio, MetodoPago, Servicio, Tatuador } from '../../lib/tipos'
import { Agenda } from './Agenda'
import { Cita } from './Cita'
import { Clientes } from './Clientes'
import { Configuracion } from './Configuracion'
import type { Contexto } from './contexto'
import { CrearEstudio } from './CrearEstudio'
import { NuevaCita } from './NuevaCita'

function LinkReservas({ estudio }: { estudio: Estudio }) {
  const [copiado, setCopiado] = useState(false)
  const link = `${location.origin}/${estudio.slug}`
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-sm">
      <a className="enlace wrap-anywhere" href={link} target="_blank" rel="noreferrer">{link.replace(/^https?:\/\//, '')}</a>
      <button className="boton-linea" onClick={() => navigator.clipboard.writeText(link).then(() => setCopiado(true))}>
        <Icono de="copiar" />{copiado ? 'Link copiado' : 'Copiar link'}
      </button>
    </p>
  )
}

export default function Panel() {
  const [sesion, setSesion] = useState<Session | null>()
  const [datos, setDatos] = useState<{ estudio: Estudio | null; tatuadores: Tatuador[]; servicios: Servicio[]; metodos: MetodoPago[] }>()
  const [error, setError] = useState('')
  const usuario = sesion?.user.id

  useEffect(() => supabase.auth.onAuthStateChange((_, s) => setSesion(s)).data.subscription.unsubscribe, [])

  const recargar = useCallback(async () => {
    const [e, t, s, m] = await Promise.all([
      supabase.from('estudios').select().maybeSingle(),
      supabase.from('tatuadores').select().order('creado_en'),
      supabase.from('servicios').select().order('creado_en'),
      supabase.from('metodos_pago').select().order('creado_en'),
    ])
    const fallo = e.error ?? t.error ?? s.error ?? m.error
    if (fallo) return setError(mensajeError(fallo))
    setError('')
    setDatos({ estudio: e.data, tatuadores: t.data!, servicios: s.data!, metodos: m.data! })
  }, [])
  useEffect(() => { if (usuario) recargar() }, [usuario, recargar])

  if (sesion === null) {
    // Un código sin usar es de quien confirmó su correo en otro navegador: aún no tiene contraseña para entrar.
    return /[?&]code=/.test(location.search)
      ? <Navigate to="/recuperar" state={{ confirmado: true }} replace />
      : <Navigate to="/entrar" replace />
  }
  const estudio = datos?.estudio
  const falta = datos && (!datos.tatuadores.some((t) => t.activo) || !datos.servicios.some((s) => s.activo)
    || !(datos.metodos.length || estudio?.instrucciones_pago))
  const pestana = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium lg:min-h-10 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-md lg:px-3 lg:text-sm ${
      isActive ? 'text-oro lg:bg-white/10' : 'text-white hover:bg-white/10'}`

  return (
    <div className="panel min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <div className="oscuro flex items-center justify-between bg-tinta px-4 py-1.5 text-white lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:justify-start lg:gap-6 lg:p-4">
        <Marca />
        {estudio && (
          <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 bg-tinta pb-[env(safe-area-inset-bottom)] lg:static lg:grid-cols-1 lg:gap-1">
            <NavLink to="/panel" end className={pestana}><Icono de="agenda" />Agenda</NavLink>
            <NavLink to="/panel/nueva" className={pestana}><Icono de="mas" />Nueva cita</NavLink>
            <NavLink to="/panel/clientes" className={pestana}><Icono de="clientes" />Clientes</NavLink>
            <NavLink to="/panel/configuracion" className={pestana}><Icono de="ajustes" />Configuración</NavLink>
          </nav>
        )}
        <button className="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium hover:bg-white/10 lg:mt-auto" onClick={() => supabase.auth.signOut()}>
          <Icono de="salir" />Salir
        </button>
      </div>
      <main className="mx-auto grid w-full max-w-6xl grid-cols-1 content-start gap-5 px-4 pt-5 pb-24 lg:px-8 lg:pt-8 lg:pb-12">
        <Aviso>{error}</Aviso>
        {!error && !datos && <Cargando />}
        {datos && !estudio && <CrearEstudio alCrear={recargar} />}
        {estudio && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
              <p className="text-2xl leading-tight font-bold tracking-tight wrap-anywhere">{estudio.nombre}</p>
              <LinkReservas estudio={estudio} />
            </div>
            <Routes>
              <Route element={<Outlet context={{ ...datos, estudio, recargar } satisfies Contexto} />}>
                <Route index element={
                  <>
                    {falta && (
                      <p className="hoja">
                        Para recibir reservas te falta agregar tatuadores con horario, servicios o métodos de pago.{' '}
                        <Link className="enlace" to="/panel/configuracion">Completar configuración</Link>
                      </p>
                    )}
                    <Agenda />
                  </>
                } />
                <Route path="nueva" element={<NuevaCita />} />
                <Route path="cita/:id" element={<Cita />} />
                <Route path="clientes" element={<Clientes />} />
                <Route path="configuracion" element={<Configuracion />} />
              </Route>
            </Routes>
          </>
        )}
      </main>
    </div>
  )
}
