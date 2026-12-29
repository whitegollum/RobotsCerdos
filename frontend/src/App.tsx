import { Route, Routes } from 'react-router'
import { Marco } from './components/Marco'
import NoEncontrada from './pages/NoEncontrada'
import Portada from './pages/Portada'

export default function App() {
  return (
    <Routes>
      <Route element={<Marco />}>
        <Route index element={<Portada />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  )
}
