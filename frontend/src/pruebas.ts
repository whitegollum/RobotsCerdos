import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom aún no abre diálogos ni crea direcciones para archivos.
// Al cerrarse, el foco vuelve a donde estaba, como en el navegador
const anteriores = new WeakMap<HTMLDialogElement, Element | null>()
HTMLDialogElement.prototype.showModal = function () {
  anteriores.set(this, document.activeElement)
  this.open = true
  this.querySelector('button')?.focus()
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
  const anterior = anteriores.get(this)
  if (anterior instanceof HTMLElement) anterior.focus()
}
// Con un diálogo abierto, lo demás no admite el foco
const enfocar = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'focus')
  ?.value as HTMLElement['focus']
HTMLElement.prototype.focus = function (opciones) {
  const abierto = document.querySelector('dialog[open]')
  if (!abierto || abierto.contains(this)) enfocar.call(this, opciones)
}
URL.createObjectURL = () => 'blob:vista'
URL.revokeObjectURL = () => undefined

// jsdom no se desplaza
window.scrollTo = () => undefined
window.scrollBy = () => undefined
Element.prototype.scrollBy = () => undefined

afterEach(cleanup)

// jsdom no coloca nada en la página. Todo mide lo que diga una prueba, o lo que un móvil
export const pantalla = { ancho: 347 }
Object.defineProperty(HTMLElement.prototype, 'clientWidth', { get: () => pantalla.ancho })
globalThis.ResizeObserver = class {
  constructor(private readonly avisar: ResizeObserverCallback) {}
  observe() {
    this.avisar([], this)
  }
  unobserve() {
    // Nada que dejar de mirar
  }
  disconnect() {
    // Nada que dejar de mirar
  }
}
// Sin animaciones, salvo en las pruebas que las comprueban
window.matchMedia = (media) =>
  Object.assign(new EventTarget(), { media, matches: true }) as unknown as MediaQueryList

afterEach(() => {
  pantalla.ancho = 347
})
