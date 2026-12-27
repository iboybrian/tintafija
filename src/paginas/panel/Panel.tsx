import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { Aviso, Cargando, Marca } from '../../componentes/ui'
import { mensajeError, supabase } from '../../lib/supabase'
import type { Estudio } from '../../lib/tipos'
import { CrearEstudio } from './CrearEstudio'

export default function Panel() {
  const [sesion, setSesion] = useState<Session | null>()
  const [estudio, setEstudio] = useState<Estudio | null>()
  const [error, setError] = useState('')
  const usuario = sesion?.user.id

  useEffect(() => supabase.auth.onAuthStateChange((_, s) => setSesion(s)).data.subscription.unsubscribe, [])

  const recargar = useCallback(async () => {
    const { data, error } = await supabase.from('estudios').select().maybeSingle()
    if (error) setError(mensajeError(error))
    else setEstudio(data)
  }, [])
  useEffect(() => { if (usuario) recargar() }, [usuario, recargar])

  if (sesion === null) return <Navigate to="/entrar" replace />
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-4">
      <header className="flex items-center justify-between"><Marca />
        <button className="enlace" onClick={() => supabase.auth.signOut()}>Salir</button>
      </header>
      <Aviso>{error}</Aviso>
      {!error && estudio === undefined && <Cargando />}
      {estudio === null && <CrearEstudio alCrear={recargar} />}
      {estudio && <h1>{estudio.nombre}</h1>}
    </div>
  )
}
