/** Solo para pruebas. */
import type { Combate, Torneo } from './lib/cuadro'

const [ANA, BOB, CID, DEA] = [1, 2, 3, 4]

const combate = (
  ronda: number,
  posicion: number,
  rivales: [number | null, number | null],
  ganador_id: number | null = null,
  se_perderian: Combate['se_perderian'] = [],
): Combate => ({
  ronda,
  posicion,
  rival_1_id: rivales[0],
  rival_2_id: rivales[1],
  ganador_id,
  es_pase: ronda === 1 && rivales[1] === null,
  se_perderian,
})

type Momento = 'recién sorteado' | 'a medias' | 'jugado'

/** Ana contra Bob y Cid contra Dea. A medias, gana Ana; jugado, Cid es campeón. */
export function torneoDeCuatro(momento: Momento = 'recién sorteado'): Torneo {
  const final = [{ ronda: 2, posicion: 0 }]
  const momentos = {
    'recién sorteado': {
      combates: [combate(1, 0, [ANA, BOB]), combate(1, 1, [CID, DEA]), combate(2, 0, [null, null])],
      siguiente: { ronda: 1, posicion: 0 },
    },
    'a medias': {
      combates: [
        combate(1, 0, [ANA, BOB], ANA),
        combate(1, 1, [CID, DEA]),
        combate(2, 0, [ANA, null]),
      ],
      siguiente: { ronda: 1, posicion: 1 },
    },
    jugado: {
      combates: [
        combate(1, 0, [ANA, BOB], ANA, final),
        combate(1, 1, [CID, DEA], CID, final),
        combate(2, 0, [ANA, CID], CID),
      ],
      siguiente: null,
    },
  }
  const { combates, siguiente } = momentos[momento]
  const disputados = combates.filter((c) => c.ganador_id !== null).length
  return {
    id: 7,
    nombre: 'Nochebuena',
    estado: 'en_directo',
    version: disputados + 1,
    fecha_creacion: '2026-12-24T18:00:00Z',
    fecha_finalizacion: null,
    participantes: ['Ana', 'Bob', 'Cid', 'Dea'].map((nombre, i) => ({
      id: i + 1,
      nombre,
      foto_url: null,
      foto_mini_url: null,
      dibujo: i + 1,
    })),
    combates,
    siguiente,
    campeon_id: momento === 'jugado' ? CID : null,
    disputados,
    total: 3,
  }
}

/** Tres robots: Ana pasa de ronda. */
export const torneoDeTres = (): Torneo => ({
  ...torneoDeCuatro(),
  participantes: torneoDeCuatro().participantes.slice(0, 3),
  combates: [
    combate(1, 0, [ANA, null], ANA),
    combate(1, 1, [BOB, CID]),
    combate(2, 0, [ANA, null]),
  ],
  siguiente: { ronda: 1, posicion: 1 },
  total: 2,
})
