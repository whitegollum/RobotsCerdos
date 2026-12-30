import { describe, expect, it } from 'vitest'
import { marcarSiguiente, torneoDe, torneoDeCuatro } from '../torneos-de-prueba'
import type { Combate, Torneo } from './cuadro'
import { alSuceder, escenaDe, pendienteDe, type Escena } from './escena'

const nuevo = torneoDeCuatro()
const aMedias = torneoDeCuatro('a medias')
const jugado = torneoDeCuatro('jugado')
const leer = (
  escena: Escena,
  torneo: Torneo,
  recibido = 0,
  seAnima: (combate: Combate) => boolean = () => true,
) => alSuceder(escena, { tipo: 'leer', torneo, recibido, seAnima })
const enCola = (escena: Escena) => escena.cola.map((c) => `${c.ronda}-${c.posicion}`)

describe('qué se anima (RF-707)', () => {
  it('una victoria se anuncia al empezar, y su resultado no se ve hasta que estalla (RF-708)', () => {
    const embestida = leer(escenaDe(nuevo, 0), aMedias)
    expect(embestida.anuncio).toEqual({ texto: 'Gana Ana', sitio: { ronda: 1, posicion: 0 } })
    const sitio = { ronda: 1, posicion: 0 }
    expect(pendienteDe(embestida, sitio)).toBe('antes')
    const bajada = alSuceder(embestida, { tipo: 'explota' })
    expect(pendienteDe(bajada, sitio)).toBe('baja')
    expect(pendienteDe(alSuceder(bajada, { tipo: 'llega' }), sitio)).toBeUndefined()
  })

  it('dos, una detrás de otra', () => {
    const primera = leer(escenaDe(aMedias, 0), jugado)
    expect(enCola(primera)).toEqual(['1-1', '2-0'])
    expect(primera.anuncio?.texto).toBe('Gana Cid')
    const segunda = alSuceder(alSuceder(primera, { tipo: 'explota' }), { tipo: 'llega' })
    expect(enCola(segunda)).toEqual(['2-0'])
    expect(segunda.fase).toBe('antes')
    expect(segunda.anuncio?.texto).toBe('¡Cid gana el torneo!')
  })

  it('tres o más, ninguna', () => {
    const escena = leer(escenaDe(nuevo, 0), jugado)
    expect(enCola(escena)).toEqual([])
    expect(escena.anuncio?.texto).toBe('Hay 3 resultados nuevos')
  })

  it('una corrección, tampoco, y se avisa (RF-714)', () => {
    const escena = leer(escenaDe(jugado, 0), aMedias)
    expect(enCola(escena)).toEqual([])
    expect(escena.anuncio).toEqual({ texto: 'Se ha corregido un resultado' })
  })

  it('en otra rama o con menos movimiento, solo el anuncio', () => {
    const escena = leer(escenaDe(nuevo, 0), aMedias, 0, () => false)
    expect(enCola(escena)).toEqual([])
    expect(escena.anuncio?.texto).toBe('Gana Ana')
  })

  it('de dos, una en otra rama', () => {
    const escena = leer(escenaDe(aMedias, 0), jugado, 0, (c) => c.ronda === 1)
    expect(enCola(escena)).toEqual(['1-1'])
    expect(escena.anuncio?.texto).toBe('Gana Cid. ¡Cid gana el torneo!')
  })

  it('tras más de 10 segundos sin noticias, el estado actual sin más', () => {
    expect(enCola(leer(escenaDe(nuevo, 0), aMedias, 10_000))).toEqual(['1-0'])
    const tarde = leer(escenaDe(nuevo, 0), aMedias, 10_001)
    expect(enCola(tarde)).toEqual([])
    expect(tarde.anuncio).toBeUndefined()
  })

  it('con la página oculta, tampoco se repite lo perdido', () => {
    const oculta = alSuceder(leer(escenaDe(nuevo, 0), aMedias), { tipo: 'oculta' })
    expect(enCola(oculta)).toEqual([])
    const deVuelta = alSuceder(oculta, { tipo: 'vuelve' })
    const leida = leer(deVuelta, jugado)
    expect(enCola(leida)).toEqual([])
    expect(leida.anuncio).toBeUndefined()
    // Desde aquí, como siempre
    expect(leida.ausente).toBe('no')
  })
})

describe('sin perder nunca el estado real (RF-710)', () => {
  it('una lectura igual no corta la animación en marcha', () => {
    const escena = leer(escenaDe(nuevo, 0), aMedias)
    expect(enCola(leer(escena, torneoDeCuatro('a medias')))).toEqual(['1-0'])
  })

  it('otra victoria a mitad acaba la primera y empieza la suya', () => {
    const cuatro = torneoDe(4)
    const una = marcarSiguiente(cuatro)
    const escena = leer(
      alSuceder(leer(escenaDe(cuatro, 0), una), { tipo: 'explota' }),
      marcarSiguiente(una),
    )
    expect(enCola(escena)).toEqual(['1-1'])
    expect(escena.fase).toBe('antes')
  })

  it('otro torneo empieza de cero', () => {
    const escena = leer(leer(escenaDe(nuevo, 0), aMedias), { ...nuevo, id: 8 })
    expect(enCola(escena)).toEqual([])
    expect(escena.anuncio).toBeUndefined()
  })

  it('de 3 a 64 robots, jugado entero, acaba sin nada pendiente (CE-703)', () => {
    for (let robots = 3; robots <= 64; robots++) {
      let torneo = torneoDe(robots)
      let escena = escenaDe(torneo, 0)
      for (let i = 0; torneo.siguiente; i++) {
        torneo = marcarSiguiente(torneo, i % 3 === 0 ? 1 : 0)
        escena = leer(escena, torneo)
        expect(escena.cola).toHaveLength(1)
        if (i % 4 === 1) escena = alSuceder(escena, { tipo: 'corta' })
        else if (i % 4 !== 2) {
          escena = alSuceder(alSuceder(escena, { tipo: 'explota' }), { tipo: 'llega' })
        }
      }
      escena = alSuceder(escena, { tipo: 'llega' })
      expect(torneo.disputados).toBe(robots - 1)
      expect(torneo.combates.filter((c) => pendienteDe(escena, c))).toEqual([])
    }
  })
})
