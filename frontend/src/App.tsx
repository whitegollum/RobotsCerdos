import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { MarcoGeneral } from './components/Marco'
import { SoloAdmin } from './components/SoloAdmin'
import { AvisosProvider } from './lib/avisos'
import { SesionProvider } from './lib/sesion'
import Entrar from './pages/Entrar'
import Gestion from './pages/Gestion'
import Historico from './pages/Historico'
import InicioClub from './pages/InicioClub'
import Liga from './pages/Liga'
import NoEncontrada from './pages/NoEncontrada'
import Portada from './pages/Portada'
import Robots from './pages/Robots'
import TorneoFinalizado from './pages/TorneoFinalizado'
import ZonaClub from './pages/ZonaClub'

const Cartel = lazy(() => import('./pages/Cartel'))
const GestionClub = lazy(() => import('./pages/GestionClub'))
const GestionFinalizados = lazy(() => import('./pages/GestionFinalizados'))
const GestionRobots = lazy(() => import('./pages/GestionRobots'))
const GestionTorneo = lazy(() => import('./pages/GestionTorneo'))
const Dirigir = lazy(() => import('./pages/Dirigir'))
const Preparar = lazy(() => import('./pages/Preparar'))
const NuevoTorneo = lazy(() => import('./pages/NuevoTorneo'))

export default function App() {
  return (
    <AvisosProvider>
      <SesionProvider>
        <Routes>
          <Route element={<MarcoGeneral />}>
            <Route index element={<Portada />} />
            <Route path="entrar" element={<Entrar />} />
            <Route path="gestion" element={<Gestion />} />
            <Route path="*" element={<NoEncontrada />} />
          </Route>
          <Route path="clubes/:clubId" element={<ZonaClub />}>
            <Route index element={<InicioClub />} />
            <Route path="robots" element={<Robots />} />
            <Route path="liga" element={<Liga />} />
            <Route path="historico" element={<Historico />} />
            <Route path="historico/:torneoId" element={<TorneoFinalizado />} />
            <Route path="gestion" element={<SoloAdmin />}>
              <Route element={<Dirigir />}>
                <Route index element={<GestionClub />} />
                <Route path="torneo" element={<GestionTorneo />} />
                <Route path="torneo/nuevo" element={<NuevoTorneo />} />
                <Route path="torneos" element={<GestionFinalizados />} />
                <Route path="robots" element={<GestionRobots />} />
                <Route path="preparar" element={<Preparar />} />
                {/* Estuvo aquí hasta 006 (RF-607) */}
                <Route path="liga" element={<Navigate to="../../liga" replace />} />
                <Route path="cartel" element={<Cartel />} />
              </Route>
            </Route>
            <Route path="*" element={<NoEncontrada />} />
          </Route>
        </Routes>
      </SesionProvider>
    </AvisosProvider>
  )
}
