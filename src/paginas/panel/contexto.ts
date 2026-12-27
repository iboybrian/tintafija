import { useOutletContext } from 'react-router'
import type { Estudio, Servicio, Tatuador } from '../../lib/tipos'

export type Contexto = { estudio: Estudio; tatuadores: Tatuador[]; servicios: Servicio[]; recargar: () => Promise<void> }
export const usarPanel = () => useOutletContext<Contexto>()
