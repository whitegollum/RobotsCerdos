import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

beforeEach(() => {
  vi.stubGlobal('fetch', () =>
    Promise.resolve(new Response('{"estado":"bien","base_de_datos":true}')),
  )
})

const abrir = (ruta: string) =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  )

describe('App', () => {
  it('la portada confirma que la API responde', async () => {
    abrir('/')
    expect(await screen.findByText('Todo funciona.')).toBeTruthy()
  })

  it('la portada no da por buena cualquier respuesta', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('{"status":"healthy"}')))
    abrir('/')
    expect(await screen.findByText('La web no está disponible ahora mismo.')).toBeTruthy()
  })

  it('una dirección desconocida lleva de vuelta al inicio', async () => {
    abrir('/no-existe')
    expect(screen.getByRole('heading', { name: 'No encontramos esta página' })).toBeTruthy()
    fireEvent.click(screen.getByRole('link', { name: 'Ir al inicio' }))
    expect(await screen.findByRole('heading', { name: 'Torneos de robots' })).toBeTruthy()
  })
})
