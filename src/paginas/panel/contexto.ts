import { useOutletContext } from 'react-router'
import type { Estudio, MetodoPago, Servicio, Tatuador } from '../../lib/tipos'

export type Contexto = {
  estudio: Estudio
  tatuadores: Tatuador[]
  servicios: Servicio[]
  metodos: MetodoPago[]
  recargar: () => Promise<void>
}
export const usarPanel = () => useOutletContext<Contexto>()
