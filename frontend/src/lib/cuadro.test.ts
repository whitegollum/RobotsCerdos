import { describe, expect, it } from 'vitest'
import { torneoDeCuatro } from '../torneos-de-prueba'
import {
  enfrentamiento,
  quedan,
  resultadosDe,
  resultadosPerdidos,
  rondasDe,
  type Combate,
} from './cuadro'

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

/** Un torneo ya jugado en el que siempre gana el primero, con los pases de ronda que tocan. */
const jugadoDe = (robots: number) => {
  const sitios = 2 ** Math.ceil(Math.log2(robots))
  const pases = sitios - robots
  const combates: Combate[] = []
  let siguiente = 0
  let vivos: number[] = []
  for (let ronda = 1, cuantos = sitios / 2; cuantos >= 1; ronda++, cuantos /= 2) {
    const ganan: number[] = []
    for (let posicion = 0; posicion < cuantos; posicion++) {
      const es_pase = ronda === 1 && posicion < pases
      const rival_1_id = ronda === 1 ? ++siguiente : (vivos[posicion * 2] ?? null)
      const rival_2_id = es_pase
        ? null
        : ronda === 1
          ? ++siguiente
          : (vivos[posicion * 2 + 1] ?? null)
      ganan.push(rival_1_id ?? 0)
      combates.push({
        ronda,
        posicion,
        rival_1_id,
        rival_2_id,
        ganador_id: rival_1_id,
        es_pase,
        se_perderian: [],
      })
    }
    vivos = ganan
  }
  return { ...torneoDeCuatro(), combates }
}

describe('cuadro', () => {
  it('de 3 a 64 robots hay un resultado por combate, y ninguno por pase (RF-610)', () => {
    for (let robots = 3; robots <= 64; robots++) {
      const rondas = resultadosDe(jugadoDe(robots))
      const combates = rondas.flatMap((r) => r.combates)
      expect(combates).toHaveLength(robots - 1)
      expect(combates.every((c) => c.rival_2_id !== null)).toBe(true)
      expect(rondas[0]?.nombre).toBe('Final')
      expect(rondas.map((r) => r.combates[0]?.ronda ?? 0)).toEqual(
        Array.from({ length: rondas.length }, (_, i) => rondas.length - i),
      )
    }
  })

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
