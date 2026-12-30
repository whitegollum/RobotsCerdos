import { describe, expect, it } from 'vitest'
import { marcarSiguiente, torneoDe, torneoDeCuatro } from '../torneos-de-prueba'
import { novedades } from './novedades'

const nuevo = torneoDeCuatro()
const aMedias = torneoDeCuatro('a medias')
const jugado = torneoDeCuatro('jugado')

const sitios = (n: ReturnType<typeof novedades>) =>
  n.que === 'victorias' ? n.combates.map((c) => [c.ronda, c.posicion]) : n.que

describe('novedades', () => {
  it('una lectura igual no trae nada', () => {
    expect(sitios(novedades(aMedias, torneoDeCuatro('a medias')))).toBe('nada')
  })

  it('un ganador nuevo es una victoria', () => {
    expect(sitios(novedades(nuevo, aMedias))).toEqual([[1, 0]])
  })

  it('varias salen por orden de ronda y posición', () => {
    const revuelto = { ...jugado, combates: jugado.combates.toReversed() }
    expect(sitios(novedades(aMedias, revuelto))).toEqual([
      [1, 1],
      [2, 0],
    ])
  })

  it('un ganador que cambia o desaparece es una corrección (RF-714)', () => {
    const cambiado = {
      ...aMedias,
      combates: aMedias.combates.map((c) => (c.ganador_id === 1 ? { ...c, ganador_id: 2 } : c)),
    }
    expect(sitios(novedades(aMedias, cambiado))).toBe('correccion')
    expect(sitios(novedades(jugado, aMedias))).toBe('correccion')
  })

  it('volver a disputar un combate corregido es una victoria', () => {
    expect(sitios(novedades(aMedias, jugado))).toEqual([
      [1, 1],
      [2, 0],
    ])
  })

  it('otro torneo no se compara', () => {
    expect(sitios(novedades(nuevo, { ...jugado, id: 8 }))).toBe('nada')
  })

  it('un pase de ronda no es una victoria: ya estaba sorteado', () => {
    const nueve = torneoDe(9)
    expect(nueve.combates.filter((c) => c.es_pase)).toHaveLength(7)
    expect(sitios(novedades(nueve, marcarSiguiente(nueve)))).toHaveLength(1)
  })
})
