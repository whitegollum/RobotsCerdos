import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import type { Torneo, TorneoResumen } from '../lib/cuadro'
import type { Usuario } from '../lib/permisos'
import { ana } from '../personas'
import { torneoDeCuatro, torneoDeTres } from '../torneos-de-prueba'

const T = '/api/clubes/1/torneos'

let enDirecto: Torneo | null
let quien: Usuario | null
let sinRed: boolean
let respuestas: Record<string, () => [number, unknown]>

const resumen: TorneoResumen = {
  id: 7,
  nombre: 'Nochebuena',
  fecha_creacion: '2026-12-24T18:00:00Z',
  fecha_finalizacion: '2026-12-24T20:00:00Z',
  campeon: 'Cid',
}
const finalizado = (torneo: Torneo): Torneo => ({
  ...torneo,
  estado: 'finalizado',
  version: torneo.version + 1,
  siguiente: null,
  fecha_finalizacion: '2026-12-24T20:00:00Z',
})

beforeEach(() => {
  enDirecto = torneoDeCuatro()
  quien = null
  sinRed = false
  respuestas = {
    'GET /api/auth/sesion': () => [200, { usuario: quien, piarapp_url: '' }],
    'GET /api/clubes/1': () => [200, { id: 1, nombre: 'Cerdos', logo_url: null }],
    [`GET ${T}/en-directo`]: () => [200, enDirecto],
    [`GET ${T}?limite=1`]: () => [200, [resumen]],
    [`GET ${T}?limite=20`]: () => [200, [resumen]],
  }
  vi.stubGlobal('fetch', (url: string, { method }: { method: string }) => {
    if (sinRed) return Promise.reject(new TypeError('Failed to fetch'))
    const [estado, datos] = respuestas[`${method} ${url}`]?.() ?? [404, { detail: 'No está' }]
    return Promise.resolve(new Response(JSON.stringify(datos), { status: estado }))
  })
})
afterEach(() => {
  vi.useRealTimers()
})

function Direccion() {
  return <output data-testid="direccion">{useLocation().pathname}</output>
}
const direccion = () => screen.getByTestId('direccion').textContent
const abrir = (ruta = '') => {
  render(
    <MemoryRouter initialEntries={[`/clubes/1${ruta}`]}>
      <App />
      <Direccion />
    </MemoryRouter>,
  )
}
const titulo = (name: string) => screen.findByRole('heading', { level: 1, name })
/** El nombre de la pestaña se pone después de pintar. */
const pestana = (nombre: string) =>
  waitFor(() => {
    expect(document.title).toBe(nombre)
  })
/** Lo que se ve destacado encima del cuadro. */
const destacado = () => document.querySelector('.destacado')?.textContent.trim()
/** Abre con el tiempo parado, y deja pasar lo que tarda en llegar cada actualización. */
const abrirParado = async (ruta?: string) => {
  vi.useFakeTimers()
  abrir(ruta)
  await pasar(0)
  await pasar(0)
}
const pasar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const sondeo = async () => {
  await pasar(3_000)
  await pasar(0)
}

describe('directo (HU-4.1)', () => {
  it('sin entrar se ve el siguiente combate y el progreso, sin botones (HU-6.2)', async () => {
    abrir()
    await titulo('Nochebuena')
    await pestana('Nochebuena · Cerdos')
    expect(destacado()).toBe('Siguiente combate, semifinalesAnaVS contra Bob')
    expect(screen.getByText('0 de 3 combates')).toBeTruthy()
    expect(screen.getByText('Aún no se ha disputado ningún combate.')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Ver el cuadro completo/ }).getAttribute('href')).toBe(
      '/clubes/1/liga',
    )
    expect(within(screen.getByRole('main')).queryAllByRole('button')).toEqual([])
    expect(screen.getByRole('link', { name: 'Entrar' })).toBeTruthy()
  })

  it('los pases no cuentan como combates (RF-405)', async () => {
    enDirecto = torneoDeTres()
    abrir()
    expect(await screen.findByText('0 de 2 combates')).toBeTruthy()
  })

  it('los resultados usan las fotos pequeñas, y el campeón la grande', async () => {
    const torneo = torneoDeCuatro('jugado')
    enDirecto = {
      ...torneo,
      participantes: torneo.participantes.map((p) => ({
        ...p,
        foto_url: '/uploads/robots/x.webp',
        foto_mini_url: '/uploads/robots/x-mini.webp',
      })),
    }
    abrir()
    await titulo('Nochebuena')
    const fotos = (donde: string) => [
      ...new Set([...document.querySelectorAll(`${donde} img`)].map((i) => i.getAttribute('src'))),
    ]
    expect(fotos('.destacado')).toEqual(['/uploads/robots/x.webp'])
    expect(fotos('.resultados')).toEqual(['/uploads/robots/x-mini.webp'])
  })

  it('si el logo del club no llega, se ve el de la web', async () => {
    respuestas['GET /api/clubes/1'] = () => [
      200,
      { id: 1, nombre: 'Cerdos', logo_url: 'https://app2.example/l.png' },
    ]
    abrir()
    await titulo('Nochebuena')
    const logo = document.querySelector('.cabecera .logo') as HTMLElement
    expect(logo.getAttribute('src')).toBe('https://app2.example/l.png')
    fireEvent.error(logo)
    expect(logo.getAttribute('src')).toBe('/logo.webp')
  })

  it('se actualiza solo hasta el campeón', async () => {
    await abrirParado()
    enDirecto = torneoDeCuatro('a medias')
    await sondeo()
    expect(destacado()).toBe('Siguiente combate, semifinalesCidVS contra Dea')
    enDirecto = torneoDeCuatro('jugado')
    await sondeo()
    expect(destacado()).toBe('CampeónCid')
  })

  it('sin conexión conserva lo último con su hora, y se recupera', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 24, 18, 42) })
    abrir()
    await pasar(0)
    await pasar(0)
    sinRed = true
    await sondeo()
    expect(screen.getByText('Sin conexión, datos de las 18:42')).toBeTruthy()
    // Nada empuja lo que se está leyendo
    expect(screen.queryByRole('alert')).toBeNull()
    expect(within(screen.getByRole('main')).queryAllByRole('button')).toEqual([])
    expect(destacado()).toBe('Siguiente combate, semifinalesAnaVS contra Bob')
    sinRed = false
    enDirecto = torneoDeCuatro('a medias')
    await sondeo()
    expect(screen.queryByText(/datos de las/)).toBeNull()
    expect(destacado()).toBe('Siguiente combate, semifinalesCidVS contra Dea')
  })

  it('si la respuesta no llega, avisa a los 15 segundos', async () => {
    await abrirParado()
    vi.stubGlobal('fetch', () => new Promise(() => undefined))
    await pasar(14_900)
    expect(screen.queryByText(/datos de las/)).toBeNull()
    await pasar(200)
    expect(screen.getByText(/^Sin conexión, datos de las/)).toBeTruthy()
  })

  it('si termina con la página abierta, se sigue viendo como finalizado', async () => {
    enDirecto = torneoDeCuatro('jugado')
    await abrirParado()
    const final = finalizado(enDirecto)
    respuestas[`GET ${T}/7`] = () => [200, final]
    enDirecto = null
    await sondeo()
    expect(screen.getByRole('heading', { name: 'Nochebuena' })).toBeTruthy()
    expect(screen.getByText('Finalizado, 24 de diciembre de 2026')).toBeTruthy()
    expect(destacado()).toBe('CampeónCid')
    // Y si empieza otro, se pasa a él
    enDirecto = { ...torneoDeCuatro(), id: 8, nombre: 'Reyes' }
    await sondeo()
    expect(screen.getByRole('heading', { name: 'Reyes' })).toBeTruthy()
  })

  it('si además se ha borrado, lo dice y ofrece el último', async () => {
    await abrirParado()
    enDirecto = null
    await sondeo()
    expect(screen.getByText('«Nochebuena» se ha borrado.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Ahora no hay torneo' })).toBeTruthy()
  })

  it('sin torneo en directo ofrece el último', async () => {
    enDirecto = null
    abrir()
    await titulo('Ahora no hay torneo')
    expect(screen.getByRole('link', { name: 'Nochebuena' }).getAttribute('href')).toBe(
      '/clubes/1/historico/7',
    )
    expect(screen.getByText('24 de diciembre de 2026 · Campeón: Cid')).toBeTruthy()
  })
})

describe('histórico (HU-4.2)', () => {
  it('se abre un torneo y se ve su cuadro', async () => {
    respuestas[`GET ${T}/7`] = () => [200, finalizado(torneoDeCuatro('a medias'))]
    abrir('/historico')
    fireEvent.click(await screen.findByRole('link', { name: 'Nochebuena' }))
    await titulo('Nochebuena')
    expect(direccion()).toBe('/clubes/1/historico/7')
    expect(destacado()).toBe('Se finalizó sin campeón')
    expect(screen.getByRole('heading', { name: 'Final' })).toBeTruthy()
  })

  it.each(['/historico/99', '/historico/x', '/historico/0'])('%s no existe', async (ruta) => {
    abrir(ruta)
    await titulo('No encontramos este torneo')
    expect(screen.getByRole('link', { name: 'Ver el histórico' }).getAttribute('href')).toBe(
      '/clubes/1/historico',
    )
  })

  it('uno en directo lleva al directo, que se actualiza solo', async () => {
    respuestas[`GET ${T}/7`] = () => [200, enDirecto]
    abrir('/historico/7')
    await titulo('Nochebuena')
    expect(direccion()).toBe('/clubes/1')
  })
})

describe('zona del club (HU-4.6, HU-4.7)', () => {
  it('se recorre sin salir de ella', async () => {
    respuestas['GET /api/clubes/1/robots'] = () => [200, []]
    abrir()
    const menu = await screen.findByRole('navigation', { name: 'Club' })
    for (const [nombre, encabezado] of [
      ['Robots', 'Robots'],
      ['Combates', 'Combates'],
      ['Histórico', 'Histórico'],
      ['Torneo', 'Nochebuena'],
    ] as const) {
      fireEvent.click(within(menu).getByRole('link', { name: nombre }))
      await titulo(encabezado)
      await pestana(`${encabezado} · Cerdos`)
      expect(screen.getByRole('link', { name: 'Cerdos' })).toBeTruthy()
      const aqui = within(menu)
        .getAllByRole('link')
        .filter((a) => a.getAttribute('aria-current') === 'page')
      expect(aqui.map((a) => a.textContent)).toEqual([nombre])
    }
  })

  it.each([
    ['', 'Nochebuena'],
    ['/liga', 'Combates'],
    ['/robots', 'Robots'],
    ['/historico', 'Histórico'],
    ['/gestion', 'Nochebuena'],
    ['/gestion/torneo', 'Nochebuena'],
    ['/gestion/torneo/nuevo', 'Nuevo torneo'],
    ['/gestion/torneos', 'Torneos finalizados'],
    ['/gestion/robots', 'Robots'],
    ['/gestion/cartel', 'Cartel con QR'],
    ['/gestion/liga', 'Combates'],
  ])('la dirección %s de siempre sigue valiendo (RF-607, RF-608)', async (ruta, encabezado) => {
    quien = ana
    respuestas['GET /api/clubes/1/robots'] = () => [200, []]
    respuestas[`GET ${T}/nombre-libre`] = () => [200, { nombre: 'x' }]
    abrir(ruta)
    await titulo(encabezado)
    expect(screen.getByRole('link', { name: 'Cerdos' }).getAttribute('href')).toBe('/clubes/1')
    expect(screen.getAllByRole('navigation', { name: 'Club' })).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Dirigir' })).toBeTruthy()
  })
})

describe('resultados (RF-610)', () => {
  const vistos = () =>
    [...document.querySelectorAll('.resultados h3, .resultados p:not(.tenue)')].map(
      (e) => e.textContent,
    )

  it('de la ronda más avanzada a la primera', async () => {
    enDirecto = torneoDeCuatro('jugado')
    abrir()
    await titulo('Nochebuena')
    expect(vistos()).toEqual(['Final', 'Cid', 'Semifinales', 'Ana', 'Cid'])
    expect(screen.getByText('Venció a Ana')).toBeTruthy()
    expect(screen.getByText('Venció a Bob')).toBeTruthy()
  })

  it('un pase de ronda no es un resultado', async () => {
    enDirecto = torneoDeTres()
    abrir()
    await titulo('Nochebuena')
    expect(vistos()).toEqual([])
  })

  it('si entra uno por arriba, se compensa lo que baja la lectura (RF-403)', async () => {
    enDirecto = torneoDeCuatro('a medias')
    await abrirParado()
    const mover = vi.spyOn(window, 'scrollBy')
    // La página, bajada 100 píxeles más allá del principio de la lista; cada fila mide 68
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const filas = [...document.querySelectorAll('.resultados li')]
      const top = filas.indexOf(this) * 68 - 40
      return { top, bottom: top + 68 } as DOMRect
    })
    enDirecto = torneoDeCuatro('jugado')
    await sondeo()
    expect(vistos()).toEqual(['Final', 'Cid', 'Semifinales', 'Ana', 'Cid'])
    expect(mover).toHaveBeenCalledExactlyOnceWith({ top: 68, behavior: 'instant' })
  })
})

describe('liga (D-13, D-14)', () => {
  it('enseña el cuadro del torneo en directo, que se actualiza', async () => {
    await abrirParado('/liga')
    expect(screen.getByRole('heading', { name: 'Semifinales' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Nochebuena' })).toBeTruthy()
    enDirecto = torneoDeCuatro('a medias')
    await sondeo()
    expect(
      screen.getByRole('button', { name: 'Semifinales: Ana contra Bob, gana Ana' }),
    ).toBeTruthy()
  })

  it('sin él, el del último finalizado', async () => {
    enDirecto = null
    respuestas[`GET ${T}/7`] = () => [200, finalizado(torneoDeCuatro('jugado'))]
    abrir('/liga')
    await screen.findByRole('heading', { name: 'Final' })
    expect(screen.getByText('Terminado')).toBeTruthy()
    expect(destacado()).toBe('CampeónCid')
  })

  it('sin ninguno, lo dice', async () => {
    enDirecto = null
    respuestas[`GET ${T}?limite=1`] = () => [200, []]
    abrir('/liga')
    await titulo('Combates')
    expect(screen.getByText(/aún no ha celebrado ningún torneo/)).toBeTruthy()
  })
})

describe('cartel (HU-4.5)', () => {
  it('lleva el club, el QR y la dirección de su zona, y se imprime', async () => {
    quien = ana
    const imprimir = vi.fn()
    vi.stubGlobal('print', imprimir)
    abrir('/gestion/cartel')
    await titulo('Cartel con QR')
    const { origin, host } = window.location
    expect(screen.getByRole('img', { name: `Código QR de ${origin}/clubes/1` })).toBeTruthy()
    expect(screen.getByText(`${host}/clubes/1`)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir' }))
    expect(imprimir).toHaveBeenCalledOnce()
  })
})

describe('gestión con otra persona dirigiendo', () => {
  let enviado: unknown[]

  beforeEach(() => {
    quien = ana
    enDirecto = torneoDeCuatro('jugado')
    enviado = []
    const lectura = fetch
    vi.stubGlobal('fetch', (url: string, opciones: { method: string; body?: string }) => {
      if (opciones.method === 'GET') return lectura(url, opciones)
      enviado.push(JSON.parse(opciones.body ?? ''))
      return Promise.resolve(
        new Response(JSON.stringify({ detail: 'El cuadro ha cambiado' }), { status: 409 }),
      )
    })
  })

  it('al finalizar se envía la versión que se leyó', async () => {
    abrir('/gestion/torneo')
    await titulo('Nochebuena')
    fireEvent.click(screen.getByRole('button', { name: /^Finalizar/ }))
    const dialogo = screen.getByRole('dialog')
    enDirecto = { ...torneoDeCuatro('a medias'), version: 9 }
    await screen.findByText('1 de 3 combates', undefined, { timeout: 4_500 })
    expect(dialogo.textContent).toContain('Campeón: Cid.')
    fireEvent.click(within(dialogo).getByRole('button', { name: /finalizar/i }))
    expect((await screen.findByRole('alert')).textContent).toBe('El cuadro ha cambiado')
    expect(enviado).toMatchObject([{ version: 4 }])
  }, 8_000)

  it('se ve lo que marca, y lo que se confirma es lo que se leyó', async () => {
    abrir('/gestion/torneo')
    await titulo('Nochebuena')
    fireEvent.click(screen.getByRole('button', { name: /Ana contra Bob/ }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Bob/ }))
    const dialogo = screen.getByRole('dialog')
    enDirecto = { ...torneoDeCuatro('a medias'), version: 9 }
    await waitFor(
      () => {
        expect(screen.getByText('1 de 3 combates')).toBeTruthy()
      },
      { timeout: 4_500 },
    )
    expect(within(dialogo).getByRole('listitem').textContent).toContain('ganó Cid')
    fireEvent.click(screen.getByRole('button', { name: 'Sí, corregir' }))
    expect((await screen.findByRole('alert')).textContent).toBe('El cuadro ha cambiado')
    expect(enviado).toMatchObject([{ version: 4, confirmado: true }])
  }, 8_000)
})
