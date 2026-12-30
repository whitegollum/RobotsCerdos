import type { Disposicion, Punto } from '../../lib/arbol'
import { mismoSitio, type Sitio } from '../../lib/cuadro'
import { Particulas } from './particulas'

export interface Victoria {
  /** El árbol y, dentro de él, lo que se mueve. */
  arbol: HTMLElement
  lienzo: HTMLCanvasElement
  disposicion: Disposicion
  sitio: Sitio
  /** Qué rival gana. */
  gana: 0 | 1
  esLaFinal: boolean
  /** Lleva la vista con el ganador, salvo que la persona la mueva (RF-713). */
  seguir: boolean
  /** Ya se puede enseñar el resultado: el perdedor ha estallado. */
  alExplotar: () => void
  /** El ganador ha aterrizado. */
  alLlegar: () => void
  corte: AbortSignal
}

const EMBESTIDA_MS = 460
const EXPLOSION_MS = 620
const BAJADA_MS = 2_100

const BLANCO = '#ffffff'
const ORO = '#ffd166'
const ROSA = '#ff9cc3'
const MENTA = '#86f0bd'
const AZUL = '#58c7ff'
const NARANJA = '#ff8a6b'

const deCada = new WeakMap<HTMLCanvasElement, Particulas>()

/** El que pierde estalla y el que gana baja volando a su siguiente combate (HU-7.2). */
export async function animarVictoria(victoria: Victoria): Promise<void> {
  const { arbol, lienzo, disposicion, sitio, gana, esLaFinal, corte } = victoria
  const combate = disposicion.combates.find((c) => mismoSitio(c, sitio))
  const via = disposicion.vias.find((v) => mismoSitio(v, sitio))
  if (!combate || !via) {
    victoria.alLlegar()
    return
  }
  const particulas = deCada.get(lienzo) ?? new Particulas(lienzo, arbol)
  deCada.set(lienzo, particulas)
  const vista = seguirA(victoria)
  const caras = [0, 1].map((i) => cara(arbol, `${sitio.ronda}-${sitio.posicion}-${i}`))
  const alCortar = () => {
    particulas.borrar()
    // Lo que React no quita, porque no lo puso
    for (const c of caras) c?.style.removeProperty('transform')
  }
  corte.addEventListener('abort', alCortar)

  try {
    const ganador = combate.rivales[gana]
    const perdedor = combate.rivales[gana === 0 ? 1 : 0]
    const dx = perdedor.x - ganador.x
    const dy = perdedor.y - ganador.y
    const medio = { x: ganador.x + dx / 2, y: ganador.y + dy / 2 }

    // 1. Toman impulso y chocan
    await tramo(EMBESTIDA_MS, corte, (k) => {
      vista.hacia(medio, 0.2)
      const e =
        k < 0.55
          ? -Math.sin(((k / 0.55) * Math.PI) / 2) * 0.16
          : -0.16 + ((k - 0.55) / 0.45) ** 2 * 0.5
      mover(caras[gana], dx * e, dy * e)
      mover(caras[gana === 0 ? 1 : 0], -dx * e, -dy * e)
    })
    for (const c of caras) c?.style.removeProperty('transform')

    // 2. Estalla el que pierde
    victoria.alExplotar()
    const fuerza = esLaFinal ? 1.7 : 1
    particulas.onda(perdedor.x, perdedor.y, 120 * fuerza, BLANCO)
    particulas.onda(medio.x, medio.y, 78 * fuerza, ORO)
    particulas.soltar('humo', perdedor, 12 * fuerza, 90, ['#6b4455', '#4a2c39'])
    particulas.soltar('chispa', perdedor, 34 * fuerza, 430 * fuerza, [BLANCO, ORO, NARANJA])
    particulas.soltar('pieza', perdedor, 20 * fuerza, 300 * fuerza, ['#aeb8c9', ROSA, '#8d97b0'])
    temblar(arbol)
    botar(caras[gana])
    await tramo(EXPLOSION_MS, corte, () => undefined)

    // 3. El ganador baja por su vía, que se ilumina a su paso
    const volador = arbol.querySelector<HTMLElement>('.volador')
    const camino = arbol.querySelector<SVGPathElement>('[data-camino]')
    if (volador && camino) {
      const largo = camino.getTotalLength()
      const inicio = Math.max(24, Math.hypot(via.sale.x - ganador.x, via.sale.y - ganador.y))
      const entrada = camino.getPointAtLength(largo)
      const final = via.llega.y - entrada.y
      const total = inicio + largo + final
      const fotoFinal =
        disposicion.combates.find((c) =>
          mismoSitio(c, { ronda: sitio.ronda + 1, posicion: Math.floor(sitio.posicion / 2) }),
        )?.foto ?? disposicion.meta.foto
      let paso = 0
      await tramo(Math.min(BAJADA_MS, 1_050 + total * 2.2), corte, (k) => {
        const e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2
        const andado = e * total
        const p = donde(andado, inicio, largo, ganador, via.sale, entrada, camino)
        const luz = Math.min(1, Math.max(0, (andado - inicio) / largo))
        camino.style.strokeDashoffset = String(1 - luz)
        camino.style.visibility = luz > 0 ? 'visible' : 'hidden'
        const foto = combate.foto + (fotoFinal - combate.foto) * e + Math.sin(k * Math.PI) * 12
        volador.style.setProperty('--foto', `${foto}px`)
        volador.style.transform = `translate(${p.x}px, ${p.y}px)`
        volador.style.visibility = 'visible'
        if (k > 0.08 && k < 0.96 && ++paso % 2 === 0) {
          const color = [ORO, ROSA, BLANCO][(paso / 2) % 3] ?? BLANCO
          particulas.estela(p.x + (Math.random() - 0.5) * (foto / 2), p.y - foto * 0.4, color)
        }
        vista.hacia(p)
      })
    }

    // 4. Aterriza. Desde aquí el árbol ya enseña lo que hay: lo que sigue es adorno
    corte.removeEventListener('abort', alCortar)
    victoria.alLlegar()
    celebrar(victoria, particulas, via.llega)
  } catch (fallo) {
    if (!corte.aborted) throw fallo
  } finally {
    corte.removeEventListener('abort', alCortar)
    vista.soltar()
  }
}

function donde(
  andado: number,
  inicio: number,
  largo: number,
  de: Punto,
  sale: Punto,
  entrada: Punto,
  camino: SVGPathElement,
): Punto {
  if (andado < inicio) {
    const j = andado / inicio
    return { x: de.x + (sale.x - de.x) * j, y: de.y + (sale.y - de.y) * j }
  }
  if (andado < inicio + largo) return camino.getPointAtLength(andado - inicio)
  return { x: entrada.x, y: entrada.y + andado - inicio - largo }
}

function celebrar(
  { arbol, sitio, disposicion, esLaFinal }: Victoria,
  particulas: Particulas,
  llega: Punto,
) {
  const lado = sitio.posicion % 2
  const siguiente = `${sitio.ronda + 1}-${Math.floor(sitio.posicion / 2)}-${lado}`
  // Cuando React haya puesto al ganador en su sitio
  requestAnimationFrame(() => {
    botar(cara(arbol, sitio.ronda === disposicion.rama.hasta ? 'meta' : siguiente))
  })
  particulas.onda(llega.x, llega.y, esLaFinal ? 170 : 58, MENTA)
  if (!esLaFinal) {
    particulas.soltar('chispa', llega, 12, 150, [MENTA, BLANCO])
    return
  }
  for (let i = 0; i < 5; i++) {
    setTimeout(() => {
      if (!arbol.isConnected) return
      const x = llega.x + (Math.random() - 0.5) * 240
      const colores = [ORO, ROSA, MENTA, AZUL, BLANCO]
      particulas.soltar('confeti', { x, y: llega.y - 28 }, 34, 430, colores)
    }, i * 260)
  }
}

const cara = (arbol: HTMLElement, sitio: string) =>
  arbol.querySelector<HTMLElement>(`[data-sitio="${sitio}"]`)

function mover(elemento: HTMLElement | null | undefined, x: number, y: number) {
  if (elemento) elemento.style.transform = `translate(${x}px, ${y}px)`
}

function botar(elemento: HTMLElement | null | undefined) {
  elemento?.animate([{ transform: 'scale(1.45, 0.6)' }, { transform: 'none' }], {
    duration: 380,
    easing: 'cubic-bezier(0.3, 1.7, 0.5, 1)',
  })
}

function temblar(arbol: HTMLElement) {
  const pasos = [
    [0, 0],
    [-7, 4],
    [6, -5],
    [-4, -2],
    [3, 2],
    [0, 0],
  ]
  arbol.animate(
    pasos.map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })),
    { duration: 340 },
  )
}

/** Repite algo en cada imagen, con el avance de 0 a 1. Si se corta, no sigue. */
function tramo(ms: number, corte: AbortSignal, paso: (k: number) => void): Promise<void> {
  return new Promise((listo, cortado) => {
    const empieza = performance.now()
    const dar = (ahora: number) => {
      if (corte.aborted) {
        cortado(new Error('Animación cortada'))
        return
      }
      const k = Math.min(1, Math.max(0, (ahora - empieza) / ms))
      try {
        paso(k)
      } catch (fallo) {
        cortado(fallo instanceof Error ? fallo : new Error('Animación fallida'))
        return
      }
      if (k < 1) requestAnimationFrame(dar)
      else listo()
    }
    requestAnimationFrame(dar)
  })
}

const GESTOS = ['pointerdown', 'wheel', 'touchmove', 'keydown']

function seguirA({ arbol, seguir }: Victoria) {
  let activo = seguir
  const dejar = () => {
    activo = false
  }
  for (const gesto of GESTOS) window.addEventListener(gesto, dejar, { passive: true })
  const lona = arbol.parentElement
  const proyectado = arbol.closest<HTMLElement>('.proyectado')
  return {
    hacia({ x, y }: Punto, suave = 0.12) {
      if (!activo || !lona) return
      const enPantalla = arbol.getBoundingClientRect().top + y
      const margen = 130
      const falta =
        enPantalla < margen
          ? enPantalla - margen
          : Math.max(0, enPantalla - (window.innerHeight - margen - 60))
      if (Math.abs(falta) > 1)
        (proyectado ?? window).scrollBy({ top: falta * suave, behavior: 'instant' })
      if (lona.scrollWidth > lona.clientWidth) {
        lona.scrollLeft += (x - lona.clientWidth / 2 - lona.scrollLeft) * suave
      }
    },
    soltar() {
      for (const gesto of GESTOS) window.removeEventListener(gesto, dejar)
    },
  }
}
