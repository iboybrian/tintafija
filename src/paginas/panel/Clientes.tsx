import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Aviso, Cargando, Etiqueta, Inicial } from '../../componentes/ui'
import { diaLocal, dinero, hora, linkWhatsapp, nombreDia } from '../../lib/formato'
import { mensajeError, supabase } from '../../lib/supabase'
import type { Cita } from '../../lib/tipos'
import { usarPanel } from './contexto'

/** La API entrega máximo 1000 filas por consulta: se piden por tandas, las más recientes primero. */
async function todasLasCitas() {
  const citas: Cita[] = []
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase.from('citas').select().order('inicio', { ascending: false }).order('id')
      .range(desde, desde + 999)
    if (error) throw error
    citas.push(...data)
    if (data.length < 1000) return citas
  }
}

const porPagar = (c: Cita) => c.estado === 'pendiente' || c.estado === 'en_revision'
const vigente = (c: Cita) => c.estado !== 'cancelada' && c.estado !== 'vencida'

/** Un cliente es un número de WhatsApp. Recibe las citas ya ordenadas, de la más nueva a la más vieja. */
function agrupar(citas: Cita[]) {
  const porNumero = new Map<string, Cita[]>()
  for (const c of citas) {
    const suyas = porNumero.get(c.cliente_whatsapp)
    if (suyas) suyas.push(c)
    else porNumero.set(c.cliente_whatsapp, [c])
  }
  return [...porNumero].map(([whatsapp, suyas]) => {
    // Primero las citas que el estudio dio por buenas: cualquiera puede reservar con el número de otra persona.
    const fiables = [...suyas.filter((c) => c.estado === 'llego' || c.estado === 'confirmada'), ...suyas]
    return {
      whatsapp,
      nombre: fiables[0].cliente_nombre,
      correo: fiables.find((c) => c.cliente_correo)?.cliente_correo,
      citas: suyas,
      vigentes: suyas.filter(vigente).length,
      faltas: suyas.filter((c) => c.estado === 'no_llego').length,
      debe: suyas.reduce((t, c) => t + (porPagar(c) ? Number(c.anticipo) : 0), 0),
    }
  }).sort((a, b) => Number(b.debe > 0) - Number(a.debe > 0))
}

const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function Clientes() {
  const { estudio, tatuadores, servicios } = usarPanel()
  const zona = estudio.zona_horaria
  const [clientes, setClientes] = useState<ReturnType<typeof agrupar>>()
  const [error, setError] = useState('')
  const [busca, setBusca] = useState('')
  const [soloPendientes, setSoloPendientes] = useState(false)

  useEffect(() => {
    todasLasCitas().then((citas) => setClientes(agrupar(citas)), (e) => setError(mensajeError(e)))
  }, [])

  if (error) return <Aviso>{error}</Aviso>
  if (!clientes) return <Cargando />

  const fecha = (iso: string) => nombreDia(diaLocal(iso, zona), { day: 'numeric', month: 'short', year: 'numeric' })
  const numero = busca.replace(/\D/g, '')
  const conDeuda = clientes.filter((c) => c.debe > 0).length
  const visibles = clientes.filter((c) => (!soloPendientes || c.debe > 0)
    && (sinTildes(c.nombre).includes(sinTildes(busca.trim())) || (numero !== '' && c.whatsapp.includes(numero))))

  return (
    <section className="hoja grid gap-3">
      <h1>Clientes ({clientes.length})</h1>
      {clientes.length === 0 ? (
        <p className="text-gris">Aquí aparecen tus clientes cuando tengan una cita.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <input type="search" aria-label="Buscar cliente" placeholder="Nombre o WhatsApp" className="entrada sm:max-w-xs"
            value={busca} onChange={(e) => setBusca(e.target.value)} />
          <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="size-5" checked={soloPendientes} onChange={(e) => setSoloPendientes(e.target.checked)} />
            Con anticipo pendiente ({conDeuda})
          </label>
        </div>
      )}
      {clientes.length > 0 && visibles.length === 0 && <p className="text-gris">Ningún cliente coincide.</p>}
      {/* shortcut: dibuja todos los clientes a la vez; paginar si un estudio pasa de unos 1000. */}
      <div>
        {visibles.map(({ whatsapp, nombre, correo, citas, vigentes, faltas, debe }) => (
          <details key={whatsapp} className="border-t border-linea py-3">
            <summary className="flex items-center gap-3">
              <Inicial de={nombre} />
              <span className="mr-auto min-w-0 wrap-anywhere">
                <span className="block font-medium">{nombre}</span>
                <span className="block text-sm text-gris">
                  {vigentes === 1 ? '1 cita' : `${vigentes} citas`}{faltas > 0 && `, no llegó ${faltas}`}
                </span>
              </span>
              {debe > 0 && <span className="text-sm font-semibold whitespace-nowrap text-alerta">Debe {dinero(debe, estudio.moneda)}</span>}
            </summary>
            <div className="grid gap-3 pt-3">
              <p className="text-sm wrap-anywhere">+{whatsapp}{correo && ` · ${correo}`}</p>
              <a className="boton-linea w-fit" target="_blank" rel="noreferrer"
                href={linkWhatsapp(whatsapp, `Hola, ${nombre}. Te escribimos de ${estudio.nombre}.`)}>Escribir por WhatsApp</a>
              <ul className="grid gap-3">
                {citas.map((c) => (
                  <li key={c.id} className="grid gap-1 border-l-2 border-linea pl-3 wrap-anywhere">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <Link className="enlace" to={`/panel/cita/${c.id}`}>{fecha(c.inicio)}, {hora(c.inicio, zona)}</Link>
                      <Etiqueta estado={c.estado} />
                    </span>
                    <span>
                      {servicios.find((s) => s.id === c.servicio_id)?.nombre} con {tatuadores.find((t) => t.id === c.tatuador_id)?.nombre}
                      {c.cliente_nombre !== nombre && `, a nombre de ${c.cliente_nombre}`}
                    </span>
                    {(c.zona_cuerpo || c.descripcion) && (
                      <span className="text-sm text-gris">{[c.zona_cuerpo, c.descripcion].filter(Boolean).join(': ')}</span>
                    )}
                    {Number(c.anticipo) > 0 && (porPagar(c) || c.anticipo_aprobado_en) && (
                      <span className="text-sm font-medium">
                        Anticipo {dinero(c.anticipo, estudio.moneda)}{' '}
                        {c.anticipo_aprobado_en ? 'recibido' : c.estado === 'en_revision' ? 'por revisar' : 'por pagar'}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </details>
        ))}
      </div>
    </section>
  )
}
