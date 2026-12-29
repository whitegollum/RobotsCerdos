import { describe, expect, it } from 'vitest'
import { torneoDeCuatro } from '../torneos-de-prueba'
import { enfrentamiento, quedan, resultadosPerdidos, rondasDe, type Combate } from './cuadro'

const deRondas = (cuantas: number) => ({
  ...torneoDeCuatro(),
  combates: Array.from({ length: cuantas }, (_, i): Combate => ({
    ronda: cuantas - i,
    posicion: 0,
    rival_1_id: null,
    rival_2_id: null,
    ganador_id: null,
    es_pase: false,
    se_perderian: [],
  })),
})

describe('cuadro', () => {
  it.each([
    [2, ['Semifinales', 'Final']],
    [6, ['Treintaidosavos', 'Dieciseisavos', 'Octavos', 'Cuartos', 'Semifinales', 'Final']],
  ])('nombra %i rondas desde el final', (cuantas, nombres) => {
    expect(rondasDe(deRondas(cuantas)).map((r) => r.nombre)).toEqual(nombres)
  })

  it('dice quién se enfrenta, aunque falte alguien', () => {
    const torneo = torneoDeCuatro('jugado')
    const [primero, , final] = torneo.combates as [Combate, Combate, Combate]
    expect(enfrentamiento(torneo, primero)).toBe('Ana contra Bob')
    expect(enfrentamiento(torneo, { ...final, rival_2_id: null })).toBe('Ana contra Por decidir')
  })

  it('enumera lo que se pierde al corregir', () => {
    const torneo = torneoDeCuatro('jugado')
    expect(resultadosPerdidos(torneo, torneo.combates[0] as Combate)).toEqual([
      'Final: Ana contra Cid, ganó Cid',
    ])
    expect(resultadosPerdidos(torneo, torneo.combates[2] as Combate)).toEqual([])
  })

  it('cuenta lo que queda', () => {
    expect(quedan(1)).toBe('Queda 1 combate por disputar')
    expect(quedan(8)).toBe('Quedan 8 combates por disputar')
  })
})
