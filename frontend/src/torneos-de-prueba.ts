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

const conAvance = (torneo: Torneo): Torneo => {
  const rondas = Math.max(...torneo.combates.map((c) => c.ronda))
  const pendiente = torneo.combates.find(
    (c) => c.rival_1_id !== null && c.rival_2_id !== null && c.ganador_id === null,
  )
  const jugados = torneo.combates.filter((c) => c.ganador_id !== null && !c.es_pase).length
  return {
    ...torneo,
    siguiente: pendiente ? { ronda: pendiente.ronda, posicion: pendiente.posicion } : null,
    campeon_id: torneo.combates.find((c) => c.ronda === rondas)?.ganador_id ?? null,
    disputados: jugados,
    version: torneo.version + 1,
  }
}

/** Recién sorteado, con los pases de ronda que tocan repartidos por el cuadro. */
export function torneoDe(robots: number): Torneo {
  const primera = 2 ** (Math.ceil(Math.log2(robots)) - 1)
  const pases = primera * 2 - robots
  const combates: Combate[] = []
  let id = 0
  for (let ronda = 1, cuantos = primera; cuantos >= 1; ronda++, cuantos /= 2) {
    for (let posicion = 0; posicion < cuantos; posicion++) {
      if (ronda > 1) {
        const previos = [0, 1].map(
          (i) =>
            combates.find((c) => c.ronda === ronda - 1 && c.posicion === posicion * 2 + i)
              ?.ganador_id ?? null,
        )
        combates.push(combate(ronda, posicion, [previos[0] ?? null, previos[1] ?? null]))
        continue
      }
      // Salteados: así también coinciden dos pases en el mismo combate siguiente
      const pasa = (posicion * 5 + 1) % primera < pases
      const uno = ++id
      combates.push(combate(1, posicion, [uno, pasa ? null : ++id], pasa ? uno : null))
    }
  }
  return conAvance({
    ...torneoDeCuatro(),
    version: 0,
    participantes: Array.from({ length: robots }, (_, i) => ({
      id: i + 1,
      nombre: `Robot ${i + 1}`,
      foto_url: null,
      foto_mini_url: null,
      dibujo: i + 1,
    })),
    combates,
    total: robots - 1,
  })
}

/** Gana uno del combate que toca. */
export function marcarSiguiente(torneo: Torneo, gana: 0 | 1 = 0): Torneo {
  const { siguiente } = torneo
  if (!siguiente) return torneo
  const toca = torneo.combates.find(
    (c) => c.ronda === siguiente.ronda && c.posicion === siguiente.posicion,
  )
  const ganador_id = (gana === 0 ? toca?.rival_1_id : toca?.rival_2_id) ?? null
  return conAvance({
    ...torneo,
    combates: torneo.combates.map((c) => {
      if (c === toca) return { ...c, ganador_id }
      if (c.ronda !== siguiente.ronda + 1 || c.posicion !== siguiente.posicion >> 1) return c
      return siguiente.posicion % 2 === 0
        ? { ...c, rival_1_id: ganador_id }
        : { ...c, rival_2_id: ganador_id }
    }),
  })
}
