import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import type { Combate, Torneo, TorneoResumen } from '../lib/cuadro'
import { ana } from '../personas'
import { torneoDeCuatro, torneoDeTres } from '../torneos-de-prueba'

const T = '/api/clubes/1/torneos'

let enDirecto: Torneo | null
/** Respuesta de cada operación, además de las lecturas básicas. */
let respuestas: Record<string, (cuerpo: unknown) => [number, unknown]>
let enviado: { operacion: string; cuerpo: unknown }[]
let leidas: string[]

const robots = ['Ana', 'Bob', 'Cid'].map((nombre, i) => ({
  id: i + 11,
  nombre,
  foto_url: null,
  foto_mini_url: null,
}))

beforeEach(() => {
  enDirecto = torneoDeCuatro()
  enviado = []
  leidas = []
  respuestas = {
    'GET /api/auth/sesion': () => [200, { usuario: ana, piarapp_url: '' }],
    'GET /api/clubes/1': () => [200, { id: 1, nombre: 'Cerdos', logo_url: null }],
    'GET /api/clubes/1/robots': () => [200, robots],
    [`GET ${T}/en-directo`]: () => [200, enDirecto],
    [`GET ${T}/nombre-libre`]: () => [200, { nombre: 'Torneo Cerdos' }],
  }
  vi.stubGlobal('fetch', (url: string, { method, body }: { method: string; body?: string }) => {
    const operacion = `${method} ${url}`
    const cuerpo: unknown = body && JSON.parse(body)
    if (method === 'GET') leidas.push(url)
    else enviado.push({ operacion, cuerpo })
    const [estado, datos] = respuestas[operacion]?.(cuerpo) ?? [404, { detail: 'Sin preparar' }]
    return Promise.resolve(
      new Response(estado === 204 ? null : JSON.stringify(datos), { status: estado }),
    )
  })
})

function Direccion() {
  return <output data-testid="direccion">{useLocation().pathname}</output>
}
const direccion = () => screen.getByTestId('direccion').textContent
const abrir = (apartado = '') => {
  render(
    <MemoryRouter initialEntries={[`/clubes/1/gestion${apartado}`]}>
      <App />
      <Direccion />
    </MemoryRouter>,
  )
}
const boton = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name })
const titulo = (name: string) => screen.findByRole('heading', { level: 1, name })
const combate = (ronda: number, posicion: number) =>
  within(document.getElementById(`combate-${ronda}-${posicion}`) as HTMLElement).getByRole('button')
const loQueDice = (ronda: number, posicion: number) =>
  combate(ronda, posicion).getAttribute('aria-label')
/** Abre un combate del árbol y elige a uno de los dos. */
const pulsar = (ronda: number, posicion: number, nombre: RegExp) => {
  fireEvent.click(combate(ronda, posicion))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: nombre }))
}
/** Lo que devolverá la API al marcar. */
const alMarcar = (torneo: Torneo) => {
  respuestas[`POST ${T}/7/marcar`] = () => {
    enDirecto = torneo
    return [200, torneo]
  }
}

describe('empezar donde toca (HU-3.5)', () => {
  it('con torneo en directo, el cuadro', async () => {
    abrir()
    await titulo('Nochebuena')
    expect(direccion()).toBe('/clubes/1/gestion/torneo')
  })

  it('sin él, uno nuevo', async () => {
    enDirecto = null
    abrir()
    await titulo('Nuevo torneo')
  })

  it.each([
    ['/torneo', 'Nochebuena', 'En curso'],
    ['/preparar', 'Preparar', 'Preparar'],
    ['/torneo/nuevo', 'Nuevo torneo', 'Preparar'],
    ['/cartel', 'Cartel con QR', 'Preparar'],
  ])('en %s se marca dónde se está', async (ruta, encabezado, activo) => {
    abrir(ruta)
    await titulo(encabezado)
    const pestanas = within(screen.getByRole('navigation', { name: 'Dirigir' }))
    const activas = pestanas.getAllByRole('link').filter((a) => a.hasAttribute('aria-current'))
    expect(activas.map((a) => a.textContent)).toEqual([activo])
  })

  it('desde «Preparar» se llega a todo (RF-615)', async () => {
    abrir('/preparar')
    await titulo('Preparar')
    const enlaces = within(screen.getByRole('main')).getAllByRole('listitem')
    expect(enlaces.map((l) => within(l).getByRole('link').getAttribute('href'))).toEqual(
      ['torneo/nuevo', 'robots', 'torneos', 'cartel'].map((r) => `/clubes/1/gestion/${r}`),
    )
  })
})

describe('marcar (HU-3.2)', () => {
  it('una pulsación marca al ganador y resalta el siguiente', async () => {
    alMarcar(torneoDeCuatro('a medias'))
    abrir('/torneo')
    await titulo('Nochebuena')
    expect(loQueDice(1, 0)).toBe('Semifinales: Ana contra Bob, siguiente combate')
    pulsar(1, 0, /Ana/)
    expect(screen.queryByRole('dialog')).toBeNull()
    await screen.findByText('Gana Ana')
    expect(enviado).toEqual([
      {
        operacion: `POST ${T}/7/marcar`,
        cuerpo: { ronda: 1, posicion: 0, ganador_id: 1, version: 1, confirmado: false },
      },
    ])
    expect(loQueDice(1, 0)).toBe('Semifinales: Ana contra Bob, gana Ana')
    expect(loQueDice(1, 1)).toBe('Semifinales: Cid contra Dea, siguiente combate')
    expect(loQueDice(2, 0)).toBe('Final: Ana contra Por decidir')
    expect(screen.getByText('1 de 3 combates')).toBeTruthy()
    // La respuesta trae el cuadro: no se vuelve a pedir
    expect(leidas.filter((l) => l.endsWith('/en-directo'))).toHaveLength(1)
  })

  it('una doble pulsación se envía una sola vez', async () => {
    alMarcar(torneoDeCuatro('a medias'))
    abrir('/torneo')
    await titulo('Nochebuena')
    pulsar(1, 0, /Ana/)
    pulsar(1, 0, /Ana/)
    await screen.findByText('Gana Ana')
    pulsar(1, 0, /Ana/)
    expect(enviado).toHaveLength(1)
  })

  it('no se puede marcar si falta un rival, y un pase no parece una victoria (RF-314)', async () => {
    enDirecto = torneoDeTres()
    abrir('/torneo')
    await titulo('Nochebuena')
    expect(loQueDice(1, 0)).toBe('Semifinales: Ana pasa de ronda sin combatir')
    expect(combate(1, 0).textContent).toBe('Pasa de ronda')
    for (const [ronda, dice] of [
      [1, 'Pasa de ronda sin combatir'],
      [2, 'Aún no se sabe quiénes serán los rivales'],
    ] as const) {
      fireEvent.click(combate(ronda, 0))
      const ficha = within(screen.getByRole('dialog'))
      expect(ficha.getByText(dice)).toBeTruthy()
      expect(ficha.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
        'Cerrar',
      ])
      fireEvent.click(boton('Cerrar'))
    }
  })

  it('anuncia al campeón y ofrece finalizar', async () => {
    enDirecto = torneoDeCuatro('a medias')
    alMarcar(torneoDeCuatro('jugado'))
    abrir('/torneo')
    await titulo('Nochebuena')
    expect(boton('Finalizar torneo').className).toContain('boton-suave')
    pulsar(1, 1, /Cid/)
    expect(await screen.findByText(/¡Cid gana el torneo!$/)).toBeTruthy()
    expect(boton('Finalizar torneo').className).toBe('boton')
    await waitFor(() => {
      expect(document.querySelector('.elige')?.textContent).toBe(' CampeónCid')
    })
  })

  it('si el cuadro ha cambiado, se dice y se enseña el actual', async () => {
    respuestas[`POST ${T}/7/marcar`] = () => {
      enDirecto = torneoDeCuatro('a medias')
      return [409, { detail: 'El cuadro ha cambiado' }]
    }
    abrir('/torneo')
    await titulo('Nochebuena')
    pulsar(1, 1, /Dea/)
    expect((await screen.findByRole('alert')).textContent).toBe('El cuadro ha cambiado')
    expect(await screen.findByText('1 de 3 combates')).toBeTruthy()
  })
})

describe('los dos botones grandes (HU-6.3, RF-614)', () => {
  const grandes = () =>
    within(screen.getByRole('group', { name: 'Combate que toca' })).getAllByRole('button')
  const grande = (nombre: RegExp) =>
    grandes().find((b) => nombre.test(b.textContent)) as HTMLElement
  const pasar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
  const abrirParado = async () => {
    vi.useFakeTimers()
    abrir('/torneo')
    for (let i = 0; i < 6; i++) await pasar(0)
  }
  afterEach(() => {
    vi.useRealTimers()
  })

  it('una pulsación marca, se ve quién gana y, tras una pausa, llega el siguiente', async () => {
    alMarcar(torneoDeCuatro('a medias'))
    await abrirParado()
    expect(screen.getByText('Toca al ganador, semifinales')).toBeTruthy()
    fireEvent.click(grande(/Ana/))
    await pasar(0)
    expect(enviado).toHaveLength(1)
    expect(grandes().map((b) => b.textContent)).toEqual([' GanaAna', 'Bob'])
    await pasar(800)
    expect(grandes().map((b) => b.textContent)).toEqual(['Cid', 'Dea'])
    expect(grandes().map((b) => b.getAttribute('aria-disabled'))).toEqual(['false', 'false'])
  })

  it('la segunda pulsación no marca el combate siguiente', async () => {
    alMarcar(torneoDeCuatro('a medias'))
    await abrirParado()
    fireEvent.click(grande(/Ana/))
    fireEvent.click(grande(/Ana/))
    await pasar(0)
    fireEvent.click(grande(/Ana/))
    await pasar(700)
    fireEvent.click(grande(/Ana/))
    expect(enviado).toHaveLength(1)
  })

  it('tampoco si acaba de marcar otra persona', async () => {
    await abrirParado()
    enDirecto = torneoDeCuatro('a medias')
    await pasar(2_500)
    await pasar(0)
    expect(grandes()[0]?.textContent).toBe(' GanaAna')
    fireEvent.click(grandes()[0] as HTMLElement)
    expect(enviado).toEqual([])
    await pasar(800)
    fireEvent.click(grande(/Cid/))
    await pasar(0)
    expect(enviado[0]?.cuerpo).toMatchObject({ posicion: 1, ganador_id: 3, version: 2 })
  })

  it('la pausa se acaba aunque sigan llegando lecturas', async () => {
    await abrirParado()
    enDirecto = torneoDeCuatro('a medias')
    await pasar(2_500)
    await pasar(400)
    enDirecto = { ...torneoDeCuatro('a medias'), version: 3 }
    fireEvent(document, new Event('visibilitychange'))
    await pasar(400)
    expect(grandes().map((b) => b.textContent)).toEqual(['Cid', 'Dea'])
  })
})

describe('corregir (HU-3.3)', () => {
  it('sin nada que perder, directamente', async () => {
    enDirecto = torneoDeCuatro('a medias')
    const [primero, ...demas] = enDirecto.combates
    alMarcar({ ...enDirecto, combates: [{ ...primero, ganador_id: 2 } as Combate, ...demas] })
    abrir('/torneo')
    await titulo('Nochebuena')
    pulsar(1, 0, /Bob/)
    await screen.findByText('Se ha corregido un resultado')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('si se pierden resultados, los enumera y espera la confirmación', async () => {
    enDirecto = torneoDeCuatro('jugado')
    alMarcar(torneoDeCuatro('a medias'))
    abrir('/torneo')
    await titulo('Nochebuena')
    pulsar(1, 0, /Bob/)
    const dialogo = screen.getByRole('dialog', { name: '¿Dar por ganador a Bob?' })
    expect(
      within(dialogo)
        .getAllByRole('listitem')
        .map((l) => l.textContent),
    ).toEqual(['Final: Ana contra Cid, ganó Cid'])
    fireEvent.click(boton('No, volver'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(enviado).toEqual([])
    pulsar(1, 0, /Bob/)
    fireEvent.click(boton('Sí, corregir'))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
    expect(enviado[0]?.cuerpo).toMatchObject({ ganador_id: 2, version: 4, confirmado: true })
  })
})

describe('finalizar (HU-3.4)', () => {
  it('avisa de lo que queda y lleva a «Nuevo torneo»', async () => {
    respuestas[`POST ${T}/7/finalizar`] = () => {
      enDirecto = null
      return [200, torneoDeCuatro()]
    }
    abrir('/torneo')
    await titulo('Nochebuena')
    fireEvent.click(boton('Finalizar torneo'))
    const dialogo = screen.getByRole('dialog', { name: '¿Finalizar Nochebuena?' })
    expect(dialogo.textContent).toContain(
      'Quedan 3 combates por disputar. El torneo se quedará sin campeón.',
    )
    expect(enviado).toEqual([])
    fireEvent.click(boton('Sí, finalizar'))
    await titulo('Nuevo torneo')
    expect(enviado).toEqual([{ operacion: `POST ${T}/7/finalizar`, cuerpo: { version: 1 } }])
    expect(screen.getByText('Torneo finalizado: Nochebuena')).toBeTruthy()
  })

  it('con campeón, lo dice', async () => {
    enDirecto = torneoDeCuatro('jugado')
    abrir('/torneo')
    await titulo('Nochebuena')
    fireEvent.click(boton('Finalizar torneo'))
    expect(screen.getByRole('dialog').textContent).toContain('Campeón: Cid.')
  })
})

describe('nuevo torneo (HU-3.1)', () => {
  const casilla = (nombre: string) => screen.findByRole('checkbox', { name: nombre })
  const nuevos = (value: string) => {
    fireEvent.change(screen.getByLabelText('Robots nuevos, uno por línea'), { target: { value } })
  }
  const nombre = () => screen.getByLabelText<HTMLInputElement>('Nombre del torneo')
  const crear = () => {
    fireEvent.click(boton('Crear torneo y sortear'))
  }

  it('cuenta lo elegido, lo envía y abre el cuadro', async () => {
    enDirecto = null
    respuestas[`POST ${T}`] = () => {
      enDirecto = torneoDeCuatro()
      return [201, enDirecto]
    }
    abrir('/torneo/nuevo')
    fireEvent.click(await casilla('Ana'))
    fireEvent.click(await casilla('Cid'))
    nuevos('Uno\n\nDos\nana')
    expect(screen.getByText('4 robots: 2 de la lista y 2 nuevos')).toBeTruthy()
    await waitFor(() => {
      expect(nombre().value).toBe('Torneo Cerdos')
    })
    crear()
    await titulo('Nochebuena')
    expect(enviado[0]?.cuerpo).toEqual({
      nombre: 'Torneo Cerdos',
      robot_ids: [11, 13],
      nuevos: ['Uno', 'Dos', 'ana'],
    })
  })

  it('si hay uno en directo, dice cuál se finaliza y espera la confirmación', async () => {
    respuestas[`POST ${T}`] = () => [201, torneoDeCuatro()]
    abrir('/torneo/nuevo')
    fireEvent.click(await casilla('Ana'))
    await screen.findByText(/«Nochebuena» está en directo/)
    crear()
    const dialogo = screen.getByRole('dialog', { name: '¿Finalizar Nochebuena?' })
    expect(dialogo.textContent).toContain('Quedan 3 combates')
    expect(enviado).toEqual([])
    fireEvent.click(boton('Finalizar y crear'))
    await titulo('Nochebuena')
    expect(enviado[0]?.cuerpo).toMatchObject({ finalizar_id: 7 })
  })

  it('un nombre repetido propone otro sin perder lo elegido', async () => {
    enDirecto = null
    respuestas[`POST ${T}`] = () => [409, { detail: 'Ya hay un torneo que se llama «Copa»' }]
    respuestas[`GET ${T}/nombre-libre?nombre=Copa`] = () => [200, { nombre: 'Copa (2)' }]
    abrir('/torneo/nuevo')
    fireEvent.click(await casilla('Ana'))
    nuevos('Uno\nDos')
    fireEvent.change(nombre(), { target: { value: 'Copa' } })
    crear()
    await waitFor(() => {
      expect(nombre().value).toBe('Copa (2)')
    })
    expect(screen.getByRole('alert').textContent).toBe(
      'Ya hay un torneo que se llama «Copa». Te proponemos «Copa (2)», y puedes cambiarlo.',
    )
    expect(screen.getByText('3 robots: 1 de la lista y 2 nuevos')).toBeTruthy()
    expect(boton('Crear torneo y sortear').disabled).toBe(false)
  })

  it('un robot con un nombre no válido dice cuál es', async () => {
    enDirecto = null
    const detail = [{ loc: ['body', 'nuevos', 1], type: 'string_too_long' }]
    respuestas[`POST ${T}`] = () => [422, { detail }]
    abrir('/torneo/nuevo')
    await casilla('Ana')
    nuevos('Uno\nDos')
    crear()
    expect((await screen.findByRole('alert')).textContent).toBe('Robot nuevo 2: es demasiado largo')
  })

  it('lo marcado sigue contando aunque el buscador lo esconda', async () => {
    enDirecto = null
    const muchos = Array.from({ length: 9 }, (_, i) => ({
      id: i + 1,
      nombre: `Robot ${i + 1}`,
      foto_url: null,
      foto_mini_url: null,
    }))
    respuestas['GET /api/clubes/1/robots'] = () => [200, muchos]
    abrir('/torneo/nuevo')
    fireEvent.click(await casilla('Robot 1'))
    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'BOT 9' } })
    expect(screen.getAllByRole('checkbox')).toHaveLength(1)
    fireEvent.click(await casilla('Robot 9'))
    expect(screen.getByText('2 robots')).toBeTruthy()
  })
})

describe('finalizados (HU-3.6)', () => {
  const resumen = (id: number, campeon: string | null): TorneoResumen => ({
    id,
    nombre: `Torneo ${id}`,
    fecha_creacion: '2026-12-24T18:00:00Z',
    fecha_finalizacion: '2026-12-24T20:00:00Z',
    campeon,
  })

  it('se listan, y se borra uno solo tras confirmar', async () => {
    let lista = [resumen(2, null), resumen(1, 'Ana')]
    respuestas[`GET ${T}?limite=20`] = () => [200, lista]
    respuestas[`DELETE ${T}/2`] = () => {
      lista = lista.slice(1)
      return [204, null]
    }
    abrir('/torneos')
    const borrar = await screen.findByRole('button', { name: 'Borrar Torneo 2' })
    expect(screen.getByText('24 de diciembre de 2026 · Sin campeón')).toBeTruthy()
    expect(screen.getByText('24 de diciembre de 2026 · Campeón: Ana')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ver más' })).toBeNull()
    fireEvent.click(borrar)
    expect(screen.getByRole('dialog', { name: '¿Borrar Torneo 2?' })).toBeTruthy()
    expect(enviado).toEqual([])
    fireEvent.click(boton('Sí, borrar'))
    expect(await screen.findByText('Torneo borrado: Torneo 2')).toBeTruthy()
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Borrar Torneo 2' })).toBeNull()
    })
    expect(await screen.findByRole('button', { name: 'Borrar Torneo 1' })).toBeTruthy()
    await waitFor(() => {
      expect(document.activeElement?.textContent).toBe('Torneos finalizados')
    })
  })

  it('pide más cuando la página viene llena', async () => {
    const pagina = Array.from({ length: 20 }, (_, i) => resumen(30 - i, null))
    respuestas[`GET ${T}?limite=20`] = () => [200, pagina]
    respuestas[`GET ${T}?limite=20&antes_de=11`] = () => [200, [resumen(10, null)]]
    abrir('/torneos')
    fireEvent.click(await screen.findByRole('button', { name: 'Ver más' }))
    expect(await screen.findByRole('button', { name: 'Borrar Torneo 10' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ver más' })).toBeNull()
  })
})
