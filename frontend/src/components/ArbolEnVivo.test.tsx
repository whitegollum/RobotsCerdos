import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Torneo } from '../lib/cuadro'
import { pantalla } from '../pruebas'
import { marcarSiguiente, torneoDe, torneoDeCuatro } from '../torneos-de-prueba'
import { ArbolEnVivo } from './ArbolEnVivo'

let ahora = 0
const conMovimiento = (hay: boolean) => {
  vi.stubGlobal('matchMedia', (media: string) =>
    Object.assign(new EventTarget(), { media, matches: !hay }),
  )
}
const pasar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

beforeEach(async () => {
  // Que se descargue antes de parar el reloj
  await import('./animaciones/victoria')
  vi.useFakeTimers()
  conMovimiento(true)
  // Lo que jsdom no sabe hacer
  Element.prototype.animate = vi.fn()
  Object.assign(SVGElement.prototype, {
    getTotalLength: () => 100,
    getPointAtLength: () => ({ x: 0, y: 0 }),
  })
  HTMLCanvasElement.prototype.getContext = () => null
  ahora = 0
})
afterEach(() => {
  vi.useRealTimers()
})

const abrir = async (torneo: Torneo, mas = {}) => {
  const dibujar = (t: Torneo) => <ArbolEnVivo torneo={t} recibido={(ahora += 100)} {...mas} />
  const { rerender, unmount } = render(dibujar(torneo))
  await pasar(0)
  return {
    unmount,
    llega: async (t: Torneo) => {
      rerender(dibujar(t))
      await pasar(0)
    },
  }
}
const arbol = () => document.querySelector('.arbol')?.innerHTML
const cara = (sitio: string) => document.querySelector(`[data-sitio="${sitio}"]`)
const anuncio = () => document.querySelector('.anuncio')?.textContent
const vacia = (sitio: string) => cara(sitio)?.textContent === '?'

describe('una victoria', () => {
  it('se anuncia antes de estallar, y el ganador no aparece abajo hasta que llega', async () => {
    const { llega } = await abrir(torneoDeCuatro())
    await llega(torneoDeCuatro('a medias'))
    expect(anuncio()).toBe('Gana Ana')
    // Embestida
    expect(document.querySelector('.rival.gana')).toBeNull()
    expect(vacia('2-0-0')).toBe(true)
    await pasar(600)
    // Ha estallado
    expect(cara('1-0-1')?.closest('.pierde')).toBeTruthy()
    expect(vacia('2-0-0')).toBe(true)
    await pasar(900)
    expect(document.querySelector<HTMLElement>('.volador')?.style.visibility).toBe('visible')
    await pasar(2_500)
    expect(vacia('2-0-0')).toBe(false)
    expect(document.querySelector('.volador')).toBeNull()
    expect(document.querySelectorAll('.via.luz')).toHaveLength(1)
    await pasar(6_000)
    expect(anuncio()).toBe('')
  })

  it('con «menos movimiento», el resultado al momento (RF-711)', async () => {
    conMovimiento(false)
    const { llega } = await abrir(torneoDeCuatro())
    await llega(torneoDeCuatro('a medias'))
    expect(anuncio()).toBe('Gana Ana')
    expect(vacia('2-0-0')).toBe(false)
    expect(document.querySelector('.volador')).toBeNull()
  })

  it('si la página se oculta a mitad, se ve lo que hay', async () => {
    const { llega } = await abrir(torneoDeCuatro())
    await llega(torneoDeCuatro('a medias'))
    await pasar(1_500)
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    fireEvent(document, new Event('visibilitychange'))
    expect(vacia('2-0-0')).toBe(false)
    expect(document.querySelector('.volador')).toBeNull()
  })

  it('si se gira el móvil a mitad, también', async () => {
    const { llega } = await abrir(torneoDeCuatro())
    await llega(torneoDeCuatro('a medias'))
    await pasar(1_500)
    pantalla.ancho = 700
    fireEvent(window, new Event('resize'))
    expect(vacia('2-0-0')).toBe(false)
    await pasar(3_000)
    expect(anuncio()).toBe('Gana Ana')
  })

  it('si falla la animación, se ve el resultado', async () => {
    Element.prototype.animate = () => {
      throw new Error('No se puede')
    }
    const { llega } = await abrir(torneoDeCuatro())
    await llega(torneoDeCuatro('a medias'))
    await pasar(600)
    expect(vacia('2-0-0')).toBe(false)
  })

  it.each([3, 9, 16, 33, 64])(
    'con %s robots acaba igual animado, sin animar y cortado (RF-710, CE-703)',
    async (robots) => {
      pantalla.ancho = 1_000
      const jugar = async (modo: 'animado' | 'quieto' | 'cortado') => {
        conMovimiento(modo !== 'quieto')
        let torneo = torneoDe(robots)
        const { llega, unmount } = await abrir(torneo)
        for (let i = 0; torneo.siguiente; i++) {
          torneo = marcarSiguiente(torneo, i % 3 === 0 ? 1 : 0)
          await llega(torneo)
          // Cortado: la siguiente llega en la embestida, tras la explosión o en plena bajada
          if (modo === 'animado') await pasar(4_000)
          if (modo === 'cortado') await pasar([200, 700, 1_800][i % 3] ?? 0)
        }
        await pasar(5_000)
        const final = screen.queryByRole('button', { name: 'Fase final' })
        if (final) fireEvent.click(final)
        // La animación deja el atributo, vacío
        const queda = arbol()?.replaceAll(' style=""', '')
        unmount()
        return queda
      }
      const quieto = await jugar('quieto')
      expect(quieto).toContain('meta campeon')
      expect(await jugar('animado')).toBe(quieto)
      expect(await jugar('cortado')).toBe(quieto)
    },
    60_000,
  )
})

describe('las ramas (RF-703)', () => {
  const partes = () =>
    within(screen.getByRole('group', { name: 'Partes del árbol' })).getAllByRole('button')
  const elegida = () => partes().find((b) => b.getAttribute('aria-pressed') === 'true')?.textContent

  /** Hasta que queda por jugar algo de la segunda rama. */
  const hasta = (torneo: Torneo, posicion: number): Torneo =>
    torneo.siguiente?.posicion === posicion ? torneo : hasta(marcarSiguiente(torneo), posicion)

  it('se abre en la del siguiente combate y no cambia sola', async () => {
    const torneo = hasta(torneoDe(32), 7)
    const { llega } = await abrir(torneo)
    expect(elegida()).toBe('Rama 1')
    const otro = marcarSiguiente(torneo)
    await llega(otro)
    await pasar(12_000)
    expect(otro.siguiente?.posicion).toBe(8)
    expect(elegida()).toBe('Rama 1')
  })

  it('de otra rama solo llega el anuncio, y «Ver» lleva a ella', async () => {
    const torneo = hasta(torneoDe(32), 8)
    const { llega } = await abrir(torneo)
    fireEvent.click(screen.getByRole('button', { name: 'Rama 1' }))
    await llega(marcarSiguiente(torneo))
    expect(document.querySelector('.volador')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Ver' }))
    expect(elegida()).toBe('Rama 2')
    expect(document.activeElement?.parentElement?.id).toBe('combate-1-8')
    expect(screen.queryByRole('button', { name: 'Ver' })).toBeNull()
  })

  it('al girar el móvil se sigue donde se estaba', async () => {
    await abrir(torneoDe(64))
    fireEvent.click(screen.getByRole('button', { name: 'Rama 3' }))
    pantalla.ancho = 1_000
    fireEvent(window, new Event('resize'))
    expect(elegida()).toBe('Rama 2')
    pantalla.ancho = 347
    fireEvent(window, new Event('resize'))
    expect(elegida()).toBe('Rama 3')
  })

  it('quien gana su rama pasa a la fase final', async () => {
    let torneo = torneoDe(32)
    while (torneo.siguiente?.ronda !== 4) torneo = marcarSiguiente(torneo)
    const { llega } = await abrir(torneo)
    await llega(marcarSiguiente(torneo))
    expect(anuncio()).toBe('Gana Robot 1 y pasa a la fase final')
    await pasar(4_000)
    expect(document.querySelector('.meta')?.textContent).toBe('Robot 1Pasa a la fase final')
  })
})

describe('en el pabellón (HU-7.3)', () => {
  const proyectar = () => {
    Object.defineProperty(document, 'fullscreenElement', {
      value: document.documentElement,
      configurable: true,
    })
    fireEvent(document, new Event('fullscreenchange'))
  }
  afterEach(() => {
    Reflect.deleteProperty(document, 'fullscreenElement')
  })

  it('sin permiso del navegador no se ofrece', async () => {
    await abrir(torneoDeCuatro(), { conCabecera: true })
    expect(screen.queryByRole('button', { name: 'Pantalla completa' })).toBeNull()
  })

  it('se ve el torneo y el siguiente, y cambia de rama sola cuando ya se ha visto', async () => {
    let torneo = torneoDe(32)
    while (torneo.siguiente?.posicion !== 7) torneo = marcarSiguiente(torneo)
    const { llega } = await abrir(torneo, { conCabecera: true })
    proyectar()
    expect(document.querySelector('.ahora')?.textContent).toContain('NochebuenaRobot 15 contra')
    expect(screen.queryByRole('group', { name: 'Partes del árbol' })).toBeNull()
    await llega(marcarSiguiente(torneo))
    await pasar(4_000)
    expect(document.getElementById('combate-1-7')).toBeTruthy()
    await pasar(3_000)
    expect(document.getElementById('combate-1-7')).toBeNull()
    expect(document.getElementById('combate-1-8')).toBeTruthy()
  })

  it('una victoria en otra rama se va a ver y se anima', async () => {
    let torneo = torneoDe(32)
    while (torneo.siguiente?.posicion !== 7) torneo = marcarSiguiente(torneo)
    const { llega } = await abrir(torneo, { conCabecera: true })
    proyectar()
    // Dos de golpe: la última de una rama y la primera de la otra
    await llega(marcarSiguiente(marcarSiguiente(torneo)))
    expect(document.getElementById('combate-1-7')).toBeTruthy()
    await pasar(4_500)
    expect(document.getElementById('combate-1-8')).toBeTruthy()
    expect(document.querySelector('.volador')).toBeTruthy()
    await pasar(4_000)
    expect(document.querySelector('.volador')).toBeNull()
  })
})

describe('«De cerca»', () => {
  it('se leen los nombres, y se puede volver', async () => {
    await abrir(torneoDe(16))
    expect(cara('1-0-0')?.parentElement?.textContent).toBe('')
    fireEvent.click(screen.getByRole('button', { name: 'De cerca' }))
    expect(cara('1-0-0')?.parentElement?.textContent).toBe('Robot 1')
    fireEvent.click(screen.getByRole('button', { name: 'Entero' }))
    expect(cara('1-0-0')?.parentElement?.textContent).toBe('')
  })
})
