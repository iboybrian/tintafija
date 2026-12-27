import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Aviso, Cargando, Etiqueta, Icono } from '../../componentes/ui'
import { diaLocal, dinero, fechaHora, hora, lunesDe, nombreDia, sumarDias } from '../../lib/formato'
import { mensajeError, supabase } from '../../lib/supabase'
import type { Cita } from '../../lib/tipos'
import { usarPanel } from './contexto'

type Datos = { semana: Cita[]; porRevisar: Cita[]; llegaron: number; faltaron: number }

export function Agenda() {
  const { estudio, tatuadores, servicios } = usarPanel()
  const zona = estudio.zona_horaria
  const hoy = diaLocal(new Date(), zona)
  const [params, setParams] = useSearchParams()
  const pedida = params.get('semana') ?? ''
  const lunes = lunesDe(/^\d{4}-\d\d-\d\d$/.test(pedida) && !isNaN(Date.parse(pedida)) ? pedida : hoy)
  const tatuador = params.get('tatuador') ?? ''
  const [datos, setDatos] = useState<Datos>()
  const [error, setError] = useState('')

  useEffect(() => {
    let vivo = true
    const asistencia = (estado: string) => supabase.from('citas').select('*', { count: 'exact', head: true })
      .eq('estado', estado).gte('inicio', new Date(Date.now() - 90 * 864e5).toISOString())
    Promise.all([
      // Un día de margen a cada lado; el corte exacto se hace abajo con la zona del estudio.
      supabase.from('citas').select().gte('inicio', sumarDias(lunes, -1)).lt('inicio', sumarDias(lunes, 9)).order('inicio'),
      supabase.from('citas').select().eq('estado', 'en_revision').order('inicio'),
      asistencia('llego'),
      asistencia('no_llego'),
    ]).then(([semana, revisar, llego, falto]) => {
      if (!vivo) return
      const e = semana.error ?? revisar.error ?? llego.error ?? falto.error
      if (e) return setError(mensajeError(e))
      setError('')
      setDatos({
        semana: semana.data!.filter((c) => lunesDe(diaLocal(c.inicio, zona)) === lunes),
        porRevisar: revisar.data!, llegaron: llego.count ?? 0, faltaron: falto.count ?? 0,
      })
    })
    return () => { vivo = false }
  }, [lunes, zona])

  const cambiar = (clave: string, valor: string) => setParams((p) => {
    if (valor) p.set(clave, valor)
    else p.delete(clave)
    return p
  }, { replace: true })

  if (error) return <Aviso>{error}</Aviso>
  if (!datos) return <Cargando />

  const nombre = (id: string) => tatuadores.find((t) => t.id === id)?.nombre
  const servicio = (id: string) => servicios.find((s) => s.id === id)?.nombre
  const activas = datos.semana.filter((c) => c.estado !== 'cancelada' && c.estado !== 'vencida')
  const aprobado = datos.semana.reduce((t, c) => t + (c.anticipo_aprobado_en ? Number(c.anticipo) : 0), 0)
  const asistencias = datos.llegaron + datos.faltaron
  const visibles = activas.filter((c) => !tatuador || c.tatuador_id === tatuador)
  const dias = [0, 1, 2, 3, 4, 5, 6].map((n) => sumarDias(lunes, n))

  return (
    <>
      {datos.porRevisar.length > 0 && (
        <section className="hoja grid gap-2">
          <h2>Comprobantes por revisar ({datos.porRevisar.length})</h2>
          <ul className="divide-y divide-linea">
            {datos.porRevisar.map((c) => (
              <li key={c.id}>
                <Link to={`/panel/cita/${c.id}`} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-3 hover:bg-fondo">
                  <Etiqueta estado={c.estado} />
                  <span className="mr-auto wrap-anywhere">
                    <span className="block font-medium">{c.cliente_nombre}</span>
                    <span className="block text-sm text-gris">{fechaHora(c.inicio, zona)}, {dinero(c.anticipo, estudio.moneda)}</span>
                  </span>
                  <Icono de="despues" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Resumen">
        <dl className="grid gap-3 sm:grid-cols-3">
          {[
            ['Citas de la semana', activas.length],
            ['Anticipos aprobados de la semana', dinero(aprobado, estudio.moneda)],
            ['Inasistencia, últimos 90 días', asistencias ? `${Math.round((datos.faltaron / asistencias) * 100)} %` : 'Sin datos aún'],
          ].map(([t, v]) => (
            <div key={t} className="hoja flex items-center justify-between gap-3 max-sm:py-3 sm:block">
              <dt className="text-sm text-gris">{t}</dt>
              <dd className="text-lg font-bold tracking-tight whitespace-nowrap tabular-nums sm:mt-1 sm:text-2xl">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="grid gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto w-full sm:w-auto">
            {nombreDia(dias[0], { day: 'numeric', month: 'long' })} al {nombreDia(dias[6], { day: 'numeric', month: 'long' })}
          </h2>
          <button className="boton-linea" aria-label="Anterior" onClick={() => cambiar('semana', sumarDias(lunes, -7))}><Icono de="antes" /></button>
          <button className="boton-linea" onClick={() => cambiar('semana', '')}>Hoy</button>
          <button className="boton-linea" aria-label="Siguiente" onClick={() => cambiar('semana', sumarDias(lunes, 7))}><Icono de="despues" /></button>
          {tatuadores.length > 1 && (
            <select aria-label="Tatuador" className="entrada sm:w-auto" value={tatuador} onChange={(e) => cambiar('tatuador', e.target.value)}>
              <option value="">Todos los tatuadores</option>
              {tatuadores.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
          )}
        </div>
        {visibles.length === 0 && <p className="hoja text-gris lg:hidden">Sin citas esta semana.</p>}
        <ol className="grid items-start gap-4 lg:grid-cols-7 lg:gap-2">
          {dias.map((dia) => {
            const citas = visibles.filter((c) => diaLocal(c.inicio, zona) === dia)
            return (
              <li key={dia} className={`grid gap-2 ${citas.length ? '' : 'max-lg:hidden'}`}>
                <h3 className={`border-b-2 pb-1 text-sm font-semibold first-letter:uppercase ${dia === hoy ? 'border-oro' : 'border-linea'}`}>
                  {nombreDia(dia, { weekday: 'long', day: 'numeric' })}{dia === hoy && ' (hoy)'}
                </h3>
                {citas.length === 0 && <p className="text-sm text-gris">Sin citas</p>}
                {citas.map((c) => (
                  <Link key={c.id} to={`/panel/cita/${c.id}`}
                    className={`grid gap-1 rounded-lg border bg-white p-3 shadow-xs wrap-anywhere hover:border-tinta lg:p-2 ${c.estado === 'pendiente' ? 'border-dashed border-borde' : 'border-linea'}`}>
                    <span className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-sm font-semibold">{hora(c.inicio, zona)}</span>
                      <Etiqueta estado={c.estado} />
                    </span>
                    <span className="font-medium">{c.cliente_nombre}</span>
                    <span className="text-sm text-gris">{servicio(c.servicio_id)} con {nombre(c.tatuador_id)}</span>
                  </Link>
                ))}
              </li>
            )
          })}
        </ol>
        {datos.semana.length > activas.length && (
          <details>
            <summary className="enlace">Canceladas y vencidas ({datos.semana.length - activas.length})</summary>
            <ul className="mt-2 grid gap-2">
              {datos.semana.filter((c) => !activas.includes(c)).map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-2">
                  <Etiqueta estado={c.estado} />
                  <Link className="enlace" to={`/panel/cita/${c.id}`}>{c.cliente_nombre}</Link>
                  <span className="text-sm text-gris">{fechaHora(c.inicio, zona)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </>
  )
}
