import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import { Aviso, Cargando } from './componentes/ui'
import './index.css'
import { Landing } from './paginas/Landing'
import { MiCita } from './paginas/MiCita'
import { Reservar } from './paginas/Reservar'

// La cuenta y el panel cargan aparte: quien reserva desde el celular no descarga la librería de Supabase.
const cuenta = () => import('./paginas/Cuenta')
const Entrar = lazy(() => cuenta().then((m) => ({ default: m.Entrar })))
const Registro = lazy(() => cuenta().then((m) => ({ default: m.Registro })))
const Recuperar = lazy(() => cuenta().then((m) => ({ default: m.Recuperar })))
const NuevaClave = lazy(() => cuenta().then((m) => ({ default: m.NuevaClave })))
const Panel = lazy(() => import('./paginas/panel/Panel'))
const legal = () => import('./paginas/Legal')
const Privacidad = lazy(() => legal().then((m) => ({ default: m.Privacidad })))
const Terminos = lazy(() => legal().then((m) => ({ default: m.Terminos })))
const EliminarCuenta = lazy(() => import('./paginas/EliminarCuenta'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Suspense fallback={<Cargando />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/entrar" element={<Entrar />} />
          <Route path="/registro" element={<Registro />} />
          <Route path="/recuperar" element={<Recuperar />} />
          <Route path="/nueva-clave" element={<NuevaClave />} />
          <Route path="/privacidad" element={<Privacidad />} />
          <Route path="/terminos" element={<Terminos />} />
          <Route path="/eliminar-cuenta" element={<EliminarCuenta />} />
          <Route path="/cita/:token" element={<MiCita />} />
          <Route path="/:slug" element={<Reservar />} />
          <Route path="/panel/*" element={<Panel />} />
          <Route path="*" element={<main className="p-4"><Aviso>Esta página no existe. Revisa el link.</Aviso></main>} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
)
