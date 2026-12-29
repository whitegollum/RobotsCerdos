import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Dialogo } from './Dialogo'

const abrir = (ocupado = false) => {
  const alCerrar = vi.fn()
  render(
    <Dialogo titulo="Babe01" ocupado={ocupado} alCerrar={alCerrar}>
      <input type="file" aria-label="Foto" />
    </Dialogo>,
  )
  return { alCerrar, dialogo: screen.getByRole('dialog', { name: 'Babe01' }) }
}

it('se cierra con Escape y con su botón', () => {
  const { alCerrar, dialogo } = abrir()
  fireEvent(dialogo, createEvent('cancel', dialogo, { cancelable: true }))
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
  expect(alCerrar).toHaveBeenCalledTimes(2)
})

it('no se cierra mientras guarda', () => {
  const { alCerrar, dialogo } = abrir(true)
  const escape = createEvent('cancel', dialogo, { cancelable: true })
  fireEvent(dialogo, escape)
  expect(escape.defaultPrevented).toBe(true)
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Cerrar' }).disabled).toBe(true)
  expect(alCerrar).not.toHaveBeenCalled()
})

it('cerrar el selector de fotos sin elegir ninguna no cierra el diálogo', () => {
  const { alCerrar } = abrir()
  const campo = screen.getByLabelText('Foto')
  fireEvent(campo, createEvent('cancel', campo, { bubbles: true }))
  expect(alCerrar).not.toHaveBeenCalled()
})
