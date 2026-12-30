import { useSyncExternalStore } from 'react'

const MENOS_MOVIMIENTO = '(prefers-reduced-motion: reduce)'

const alCambiarMovimiento = (avisar: () => void) => {
  const consulta = window.matchMedia(MENOS_MOVIMIENTO)
  consulta.addEventListener('change', avisar)
  return () => {
    consulta.removeEventListener('change', avisar)
  }
}
/** Si el dispositivo pide menos movimiento, no hay animaciones (RF-711). */
export const useMenosMovimiento = () =>
  useSyncExternalStore(alCambiarMovimiento, () => window.matchMedia(MENOS_MOVIMIENTO).matches)

const alCambiarPantalla = (avisar: () => void) => {
  document.addEventListener('fullscreenchange', avisar)
  return () => {
    document.removeEventListener('fullscreenchange', avisar)
  }
}
/** Pantalla completa. En un iPhone no se puede. */
export const usePantallaCompleta = () => ({
  sePuede: document.fullscreenEnabled,
  completa: useSyncExternalStore(alCambiarPantalla, () => Boolean(document.fullscreenElement)),
  // La página entera, y no solo el árbol: así también se ven los avisos
  entrar: () => {
    document.documentElement.requestFullscreen().catch(() => undefined)
  },
  salir: () => {
    document.exitFullscreen().catch(() => undefined)
  },
})
