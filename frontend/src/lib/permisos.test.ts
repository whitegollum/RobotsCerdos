import { expect, it } from 'vitest'
import { ana, marta } from '../personas'
import { clubesQueAdministra, rolEnClub } from './permisos'

it('el rol es el de cada club', () => {
  expect(rolEnClub(ana, 1)).toBe('administrador')
  expect(rolEnClub(ana, 4)).toBe('socio')
  expect(rolEnClub(ana, 9)).toBeNull()
  expect(rolEnClub(null, 1)).toBeNull()
})

it('el superadministrador lo es en todos', () => {
  expect(rolEnClub(marta, 9)).toBe('administrador')
})

it('clubes que administra', () => {
  expect(clubesQueAdministra(ana).map((c) => c.club_id)).toEqual([1])
})
