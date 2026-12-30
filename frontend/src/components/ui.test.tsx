import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import type { Recurso } from '../lib/useApi'
import { Carga } from './ui'

const pintar = (parte: Partial<Recurso<string[]>>) => {
  const recargar = vi.fn()
  const nada = {
    datos: undefined,
    error: undefined,
    cargando: false,
    recibido: undefined,
    poner: vi.fn(),
  }
  const recurso = { ...nada, recargar, ...parte }
  render(
    <Carga recurso={recurso} vacio="Aún no hay robots">
      {(robots) => <p>{robots.join(', ')}</p>}
    </Carga>,
  )
  return recargar
}

describe('Carga', () => {
  it('avisa de que está cargando', () => {
    pintar({ cargando: true })
    expect(screen.getByRole('status').textContent).toContain('Cargando')
  })

  it('enseña el error y permite reintentar', () => {
    const recargar = pintar({ error: new ApiError('No hay conexión', 0) })
    expect(screen.getByRole('alert').textContent).toContain('No hay conexión')
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(recargar).toHaveBeenCalledOnce()
  })

  it('distingue la lista vacía', () => {
    pintar({ datos: [] })
    expect(screen.getByText('Aún no hay robots')).toBeTruthy()
  })

  it('enseña el contenido, con el error encima si falló una recarga', () => {
    pintar({ datos: ['Babe01', 'Scorpig'], error: new ApiError('No hay conexión', 0) })
    expect(screen.getByText('Babe01, Scorpig')).toBeTruthy()
    expect(screen.getByRole('alert')).toBeTruthy()
  })
})
