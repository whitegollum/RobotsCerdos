import { describe, expect, it } from 'vitest'
import { enOrden, motivoDeRechazo } from './robots'

const MB = 1024 * 1024

it('ordena como en español, sin tocar la lista recibida', () => {
  const robots = ['Zeta', 'Ñu', 'babe10', 'Oso', 'Babe2', 'Álvaro', 'Nube'].map((nombre, id) => ({
    id,
    nombre,
    foto_url: null,
    foto_mini_url: null,
  }))
  expect(enOrden(robots).map((r) => r.nombre)).toEqual([
    'Álvaro',
    'Babe2',
    'babe10',
    'Nube',
    'Ñu',
    'Oso',
    'Zeta',
  ])
  expect(robots[0]?.nombre).toBe('Zeta')
})

describe('motivoDeRechazo', () => {
  it.each([
    ['image/jpeg', 10 * MB],
    ['image/png', 1],
    ['image/webp', 1],
    ['', 1],
  ])('admite «%s» de %i bytes', (type, size) => {
    expect(motivoDeRechazo({ type, size })).toBeNull()
  })

  it.each([
    ['image/heic', 1, 'no es una foto'],
    ['image/svg+xml', 1, 'no es una foto'],
    ['application/pdf', 1, 'no es una foto'],
    ['image/jpeg', 10 * MB + 1, 'más de 10 MB'],
  ])('rechaza «%s» de %i bytes', (type, size, motivo) => {
    expect(motivoDeRechazo({ type, size })).toContain(motivo)
  })
})
