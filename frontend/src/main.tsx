import '@fontsource-variable/host-grotesk/wght.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import './estilos/index.css'

const raiz = document.getElementById('raiz')
if (!raiz) throw new Error('Falta #raiz en index.html')

createRoot(raiz).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
