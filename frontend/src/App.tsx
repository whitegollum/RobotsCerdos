import { lazy, Suspense } from 'react'
import { Outlet, Route, Routes } from 'react-router'
import { Marco } from './components/Marco'
import { SoloAdmin } from './components/SoloAdmin'
import { Cargando } from './components/ui'
import { AvisosProvider } from './lib/avisos'
import { useClub } from './lib/club'
import { SesionProvider } from './lib/sesion'
import Entrar from './pages/Entrar'
import Gestion from './pages/Gestion'
import InicioClub from './pages/InicioClub'
import NoEncontrada from './pages/NoEncontrada'
import Portada from './pages/Portada'
import Robots from './pages/Robots'
import ZonaClub from './pages/ZonaClub'

const GestionClub = lazy(() => import('./pages/GestionClub'))
const GestionRobots = lazy(() => import('./pages/GestionRobots'))

function CargaDiferida() {
  return (
    <Suspense fallback={<Cargando />}>
      <Outlet context={useClub()} />
    </Suspense>
  )
}

export default function App() {
  return (
    <AvisosProvider>
      <SesionProvider>
        <Routes>
          <Route element={<Marco />}>
            <Route index element={<Portada />} />
            <Route path="entrar" element={<Entrar />} />
            <Route path="gestion" element={<Gestion />} />
            <Route path="clubes/:clubId" element={<ZonaClub />}>
              <Route index element={<InicioClub />} />
              <Route path="robots" element={<Robots />} />
              <Route path="gestion" element={<SoloAdmin />}>
                <Route element={<CargaDiferida />}>
                  <Route index element={<GestionClub />} />
                  <Route path="robots" element={<GestionRobots />} />
                </Route>
              </Route>
              <Route path="*" element={<NoEncontrada />} />
            </Route>
            <Route path="*" element={<NoEncontrada />} />
          </Route>
        </Routes>
      </SesionProvider>
    </AvisosProvider>
  )
}
