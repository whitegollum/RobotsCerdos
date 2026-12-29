import { describe, expect, it } from 'vitest'
import { contar, contiene, lineas, textoDeCuenta } from './seleccion'

const robots = ['Babe01', 'Álvaro', 'Ñu'].map((nombre, i) => ({
  id: i + 1,
  nombre,
  foto_url: null,
  foto_mini_url: null,
}))

describe('selección de robots', () => {
  it('separa las líneas y descarta las vacías', () => {
    expect(lineas(' Uno \n\n  \nDos\r\n')).toEqual(['Uno', 'Dos'])
  })

  it.each([
    [[], [], '0 robots'],
    [[1], [], '1 robot'],
    [[1, 2], ['Uno'], '3 robots: 2 de la lista y 1 nuevo'],
    // Escribir uno que ya está es lo mismo que marcarlo
    [[1], ['BABE01', 'ñu', 'Uno', 'uno ', 'Dos'], '4 robots: 2 de la lista y 2 nuevos'],
    // Marcado, pero borrado por otra persona
    [[1, 99], [], '1 robot'],
  ])('con %j y %j: %s', (marcados, nuevos, texto) => {
    expect(textoDeCuenta(contar(robots, new Set(marcados), nuevos))).toBe(texto)
  })

  it('busca sin fijarse en tildes ni mayúsculas', () => {
    expect(contiene('Álvaro Ñu', 'alv')).toBe(true)
    expect(contiene('Alvaro', 'ÁLV')).toBe(true)
    expect(contiene('Babe', 'bobe')).toBe(false)
    expect(contiene('Babe', '')).toBe(true)
  })
})
