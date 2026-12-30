import { expect, it } from 'vitest'
import { torneoDeCuatro } from '../torneos-de-prueba'
import { esAnterior } from './directo'

it('solo es anterior una versión más baja del mismo torneo', () => {
  const torneo = { ...torneoDeCuatro(), version: 5 }
  expect(esAnterior({ ...torneo, version: 4 }, torneo)).toBe(true)
  expect(esAnterior({ ...torneo, version: 5 }, torneo)).toBe(false)
  expect(esAnterior({ ...torneo, version: 6 }, torneo)).toBe(false)
  // Otro torneo empieza a contar desde el principio
  expect(esAnterior({ ...torneo, id: 8, version: 1 }, torneo)).toBe(false)
  expect(esAnterior(null, torneo)).toBe(false)
  expect(esAnterior(torneo, null)).toBe(false)
})
