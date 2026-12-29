import { describe, expect, it } from 'vitest'
import { idDeClub, rutaInterna, rutaParaEntrar } from './rutas'

describe('rutaInterna', () => {
  it.each([
    null,
    '',
    'https://otra-web.com',
    '//otra-web.com',
    '/\\otra-web.com',
    '/\t/otra-web.com',
    ' /clubes/1',
    'javascript:alert(1)',
    '/api/auth/salir',
  ])('no admite %j', (ruta) => {
    expect(rutaInterna(ruta)).toBe('/')
  })

  it.each(['/', '/clubes/1/gestion', '/clubes/1?torneo=3#final', '/apicultura'])(
    'admite %s',
    (ruta) => {
      expect(rutaInterna(ruta)).toBe(ruta)
    },
  )
})

it('rutaParaEntrar conserva la dirección entera', () => {
  expect(rutaParaEntrar('/clubes/1?a=1&b=2')).toBe(
    '/api/auth/entrar?volver=%2Fclubes%2F1%3Fa%3D1%26b%3D2',
  )
})

it.each([
  ['1', 1],
  ['2147483647', 2147483647],
  ['2147483648', null],
  ['0', null],
  ['01', null],
  ['1.5', null],
  ['x', null],
  [undefined, null],
])('idDeClub(%j) es %j', (texto, id) => {
  expect(idDeClub(texto)).toBe(id)
})
