import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import { Cargando } from './componentes/ui'
import './index.css'
import { MiCita } from './paginas/MiCita'
import { Reservar } from './paginas/Reservar'
import { Entrar, NuevaClave, Recuperar, Registro } from './paginas/Cuenta'

const Panel = lazy(() => import('./paginas/panel/Panel'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Suspense fallback={<Cargando />}>
        <Routes>
          <Route path="/entrar" element={<Entrar />} />
          <Route path="/registro" element={<Registro />} />
          <Route path="/recuperar" element={<Recuperar />} />
          <Route path="/nueva-clave" element={<NuevaClave />} />
          <Route path="/cita/:token" element={<MiCita />} />
          <Route path="/:slug" element={<Reservar />} />
          <Route path="/panel/*" element={<Panel />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
)
