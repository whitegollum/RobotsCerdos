import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom aún no abre diálogos ni crea direcciones para archivos
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
}
URL.createObjectURL = () => 'blob:vista'
URL.revokeObjectURL = () => undefined

afterEach(cleanup)
