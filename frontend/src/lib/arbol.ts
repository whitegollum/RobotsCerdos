import type { Sitio } from './cuadro'

/** Un trozo del árbol que cabe en la pantalla: el torneo entero, una rama o la fase final. */
export interface Rama {
  nombre: string
  desde: number
  hasta: number
  /** Qué trozo es, de izquierda a derecha. */
  indice: number
  /** A dónde baja quien la gana. */
  acaba: 'campeon' | 'fase final'
}

export interface Punto {
  x: number
  y: number
}

interface Caja extends Punto {
  ancho: number
  alto: number
}

/** Cómo caben los dos rivales: con su nombre, solo las fotos o una encima de otra. */
export type Tamano = 'nombre' | 'caras' | 'pila'

export interface CombateColocado extends Sitio, Caja {
  tamano: Tamano
  foto: number
  /** El centro de la foto de cada rival. */
  rivales: [Punto, Punto]
}

export interface Via extends Sitio {
  /** El trazo, de debajo de un combate al borde del siguiente. */
  d: string
  sale: Punto
  /** El centro de la foto a la que llega. */
  llega: Punto
}

export interface Disposicion {
  rama: Rama
  ancho: number
  alto: number
  combates: CombateColocado[]
  vias: Via[]
  /** El sitio del campeón o, en una rama, el de quien pasa a la fase final. */
  meta: Caja & { foto: number; centro: Punto }
}

interface Espacio {
  ancho: number
  /** Si tiene que caber también de alto, como en pantalla completa. */
  alto?: number | undefined
  /** Cuánto ha ampliado la letra quien mira: 2 es el doble. */
  letra?: number
  /** Más ancho que la pantalla, para que se lean todos los nombres. */
  cerca?: boolean
}

const MOVIL = 16
const MONITOR = 32
/** Lo menos que puede medir un combate de la primera ronda en un monitor. */
const ANCHO_MINIMO = 43

/** Cuántos sitios de la primera ronda se ven a la vez (RF-703). */
export const sitiosQueCaben = (ancho: number): number =>
  ancho / (MONITOR / 2) >= ANCHO_MINIMO ? MONITOR : MOVIL

/** El árbol entero si cabe. Si no, ramas iguales y la fase final que las une. */
export function ramasDe(rondas: number, sitios: number): Rama[] {
  const caben = Math.log2(sitios)
  if (rondas <= caben) {
    return [{ nombre: 'Todo', desde: 1, hasta: rondas, indice: 0, acaba: 'campeon' }]
  }
  return [
    ...Array.from({ length: 2 ** (rondas - caben) }, (_, indice): Rama => ({
      nombre: `Rama ${indice + 1}`,
      desde: 1,
      hasta: caben,
      indice,
      acaba: 'fase final',
    })),
    { nombre: 'Fase final', desde: caben + 1, hasta: rondas, indice: 0, acaba: 'campeon' },
  ]
}

export const estaEn = ({ desde, hasta, indice }: Rama, { ronda, posicion }: Sitio): boolean =>
  ronda >= desde && ronda <= hasta && Math.floor(posicion / 2 ** (hasta - ronda)) === indice

interface Medidas {
  tamano: Tamano
  ancho: number
  alto: number
  foto: number
}

function medidasDe(celda: number, letra: number, justo: boolean): Medidas {
  // Con una sola línea, por debajo de 200 se leería «Robot…»
  if (celda >= (justo ? 200 : 150) * letra) {
    const foto = justo ? 38 : 48
    const lineas = justo ? 1 : 2
    return {
      tamano: 'nombre',
      ancho: Math.min(celda - 10, 250 * letra),
      alto: foto + 20 + Math.ceil(lineas * 16 * letra),
      foto,
    }
  }
  if (celda >= (justo ? 70 : 76)) {
    const ancho = Math.min(celda - 8, 110)
    const foto = Math.min(38, ancho / 2 - 6)
    return { tamano: 'caras', ancho, alto: foto + 14, foto }
  }
  // Ocupa toda su celda: es lo que se toca con el dedo
  const foto = Math.min(34, celda - 9)
  return { tamano: 'pila', ancho: celda, alto: 2 * foto + 14, foto }
}

/** El sitio de cada cosa, con la primera ronda arriba (RF-701, RF-702). */
export function colocar(rama: Rama, espacio: Espacio): Disposicion {
  const { letra = 1, alto } = espacio
  const normal = colocarEn(rama, espacio, letra, false)
  return alto !== undefined && normal.alto > alto ? colocarEn(rama, espacio, letra, true) : normal
}

function colocarEn(rama: Rama, espacio: Espacio, letra: number, justo: boolean): Disposicion {
  const cuantos = (ronda: number) => 2 ** (rama.hasta - ronda)
  const ancho = espacio.cerca
    ? Math.max(espacio.ancho, cuantos(rama.desde) * 176 * letra)
    : espacio.ancho
  const rondas = Array.from({ length: rama.hasta - rama.desde + 1 }, (_, i) => rama.desde + i)
  const filas = rondas.map((ronda) => {
    const celda = ancho / cuantos(ronda)
    return { ronda, celda, ...medidasDe(celda, letra, justo) }
  })

  const arriba = 20
  const abajo = 6
  const foto = justo ? 48 : 62
  const altoMeta = foto + 22 + Math.ceil(40 * letra)
  const ocupado = filas.reduce((suma, f) => suma + f.alto, arriba + abajo + altoMeta)
  const [menor, mayor] = justo ? [22, 60] : [48, 96]
  const libre = espacio.alto === undefined ? 56 : (espacio.alto - ocupado) / filas.length
  const hueco = Math.max(menor, Math.min(mayor, libre))

  const combates: CombateColocado[] = []
  let y = arriba
  for (const { ronda, celda, ...medidas } of filas) {
    const n = cuantos(ronda)
    for (let i = 0; i < n; i++) {
      const centro = celda * (i + 0.5)
      combates.push({
        ronda,
        posicion: rama.indice * n + i,
        x: centro - medidas.ancho / 2,
        y,
        ...medidas,
        rivales: rivalesEn(centro, y, medidas),
      })
    }
    y += medidas.alto + hueco
  }
  const anchoMeta = Math.min(250 * letra, ancho - 12)
  const meta = {
    x: (ancho - anchoMeta) / 2,
    y,
    ancho: anchoMeta,
    alto: altoMeta,
    foto,
    centro: { x: ancho / 2, y: y + 8 + foto / 2 },
  }

  return {
    rama,
    ancho,
    alto: y + altoMeta + abajo,
    combates,
    vias: combates.map((c) => viaDesde(c, combates, meta)),
    meta,
  }
}

function rivalesEn(
  centro: number,
  y: number,
  { tamano, ancho, alto, foto }: Medidas,
): [Punto, Punto] {
  if (tamano === 'pila') {
    return [
      { x: centro, y: y + 5 + foto / 2 },
      { x: centro, y: y + alto - 5 - foto / 2 },
    ]
  }
  const medio = tamano === 'nombre' ? y + 8 + foto / 2 : y + alto / 2
  return [
    { x: centro - ancho / 4, y: medio },
    { x: centro + ancho / 4, y: medio },
  ]
}

function viaDesde(
  { ronda, posicion, x, y, ancho, alto }: CombateColocado,
  combates: CombateColocado[],
  meta: Disposicion['meta'],
): Via {
  const siguiente = combates.find(
    (c) => c.ronda === ronda + 1 && c.posicion === Math.floor(posicion / 2),
  )
  const llega = siguiente ? siguiente.rivales[posicion % 2 === 0 ? 0 : 1] : meta.centro
  const sale = { x: x + ancho / 2, y: y + alto }
  return { ronda, posicion, sale, llega, d: trazo(sale, { x: llega.x, y: (siguiente ?? meta).y }) }
}

/** Baja, cruza a media altura con las esquinas redondeadas y vuelve a bajar. */
function trazo(de: Punto, a: Punto): string {
  const medio = (de.y + a.y) / 2
  const curva = Math.min(12, Math.abs(a.x - de.x) / 2)
  if (curva < 0.5) return `M${de.x} ${de.y}L${a.x} ${a.y}`
  if (curva < 12) return `M${de.x} ${de.y}C${de.x} ${medio} ${a.x} ${medio} ${a.x} ${a.y}`
  const lado = Math.sign(a.x - de.x) * curva
  return [
    `M${de.x} ${de.y}V${medio - curva}`,
    `Q${de.x} ${medio} ${de.x + lado} ${medio}H${a.x - lado}`,
    `Q${a.x} ${medio} ${a.x} ${medio + curva}V${a.y}`,
  ].join('')
}
