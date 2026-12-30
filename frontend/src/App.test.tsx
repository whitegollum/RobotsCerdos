import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { api } from './lib/api'
import type { Usuario } from './lib/permisos'
import { ana, luis, marta } from './personas'

const PIARAPP = 'https://app2.example.org'

/** API de mentira: quién ha entrado y qué responde cada ruta. */
let quien: Usuario | null
let respuestas: Record<string, () => [number, unknown]>

beforeEach(() => {
  quien = null
  respuestas = {
    'GET /api/clubes': () => [200, []],
    'GET /api/clubes/1/torneos?limite=1': () => [200, []],
    'GET /api/auth/sesion': () => [200, { usuario: quien, piarapp_url: PIARAPP }],
    'GET /api/clubes/1': () => [200, { id: 1, nombre: 'Cerdos Voladores', logo_url: null }],
    'GET /api/clubes/4': () => [200, { id: 4, nombre: 'Club de ejemplo', logo_url: null }],
    'GET /api/clubes/1/torneos/en-directo': () => [200, null],
    'POST /api/auth/salir': () => {
      quien = null
      return [204, null]
    },
  }
  vi.stubGlobal('fetch', (url: string, { method }: { method: string }) => {
    const [estado, cuerpo] = respuestas[`${method} ${url}`]?.() ?? [
      404,
      { detail: 'No encontramos este club' },
    ]
    return Promise.resolve(
      new Response(estado === 204 ? null : JSON.stringify(cuerpo), { status: estado }),
    )
  })
})

function Direccion() {
  const { pathname, search } = useLocation()
  return <data data-testid="direccion">{pathname + search}</data>
}
const direccion = () => screen.getByTestId('direccion').textContent

const abrir = (ruta: string, usuario: Usuario | null = null) => {
  quien = usuario
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
      <Direccion />
    </MemoryRouter>,
  )
}

const titulo = (name: string) => screen.findByRole('heading', { name })
const enlace = async (name: string) =>
  (await screen.findByRole('link', { name })).getAttribute('href')

describe('portada', () => {
  const club = (id: number, nombre: string, en_directo = false) => ({
    id,
    nombre,
    logo_url: null,
    en_directo,
  })

  it('con varios clubes se elige, y se señala el que está en directo', async () => {
    respuestas['GET /api/clubes'] = () => [200, [club(4, 'Zorros', true), club(1, 'Bielas')]]
    abrir('/')
    await titulo('Torneos de robots')
    expect(screen.getAllByRole('listitem').map((l) => l.textContent)).toEqual([
      'ZorrosEn directo',
      'Bielas',
    ])
    expect(await enlace('Bielas')).toBe('/clubes/1')
    await waitFor(() => {
      expect(document.title).toBe('Torneos de robots · Robots Cerdos Voladores')
    })
  })

  it('con uno solo se va a su zona', async () => {
    respuestas['GET /api/clubes'] = () => [200, [club(1, 'Cerdos Voladores')]]
    abrir('/')
    await titulo('Este club aún no ha publicado torneos')
    expect(direccion()).toBe('/clubes/1')
  })

  it('sin ninguno, lo dice', async () => {
    abrir('/')
    expect(await screen.findByText(/Aún no hay ningún club/)).toBeTruthy()
  })

  it('una dirección desconocida lleva de vuelta al inicio', async () => {
    abrir('/no-existe')
    await titulo('No encontramos esta página')
    fireEvent.click(screen.getByRole('link', { name: 'Ir al inicio' }))
    await titulo('Torneos de robots')
  })
})

describe('entrar', () => {
  it('desde un club se vuelve a él, y desde la portada se elige club', async () => {
    abrir('/clubes/1')
    expect(await enlace('Entrar')).toBe('/api/auth/entrar?volver=%2Fclubes%2F1')
    fireEvent.click(screen.getByRole('link', { name: 'Robots Cerdos Voladores' }))
    await titulo('Torneos de robots')
    expect(await enlace('Entrar')).toBe('/api/auth/entrar?volver=%2Fgestion')
  })

  it('un enlace directo a la gestión se conserva', async () => {
    abrir('/clubes/1/gestion')
    await titulo('Entrar')
    expect(await enlace('Entrar con PiarApp')).toBe(
      '/api/auth/entrar?volver=%2Fclubes%2F1%2Fgestion',
    )
    expect(await enlace('Seguir sin entrar')).toBe('/clubes/1')
  })

  it.each([
    ['cancelado', 'No has entrado', 'Entrar con PiarApp'],
    ['caducado', 'No se ha podido entrar', 'Entrar con PiarApp'],
    ['no-disponible', 'PiarApp no está disponible ahora mismo', 'Reintentar'],
    ['demasiados', 'Demasiados intentos seguidos', 'Entrar con PiarApp'],
    ['constructor', 'Entrar', 'Entrar con PiarApp'],
  ])('explica el error %s', async (error, texto, boton) => {
    abrir(`/entrar?error=${error}&volver=/clubes/4`)
    await titulo(texto)
    expect(await enlace(boton)).toBe('/api/auth/entrar?volver=%2Fclubes%2F4')
  })

  it('no sale de la web aunque el enlace lo pida', async () => {
    abrir('/entrar?volver=//otra-web.com', ana)
    await waitFor(() => {
      expect(direccion()).toBe('/')
    })
  })
})

describe('zona del club', () => {
  it('quien administra ve la gestión y los enlaces a PiarApp', async () => {
    abrir('/clubes/1', ana)
    fireEvent.click(await screen.findByRole('link', { name: 'Dirigir' }))
    await titulo('Nuevo torneo')
    fireEvent.click(screen.getByText('Ana García'))
    expect(await enlace('Mi cuenta en PiarApp')).toBe(`${PIARAPP}/perfil`)
    expect(await enlace('Gestionar administradores')).toBe(`${PIARAPP}/clubes/1/miembros`)
  })

  it('un socio la ve con su nombre y sin gestión', async () => {
    abrir('/clubes/1', luis)
    await titulo('Este club aún no ha publicado torneos')
    await screen.findByText('Luis Ortega')
    expect(screen.queryByRole('link', { name: 'Dirigir' })).toBeNull()
    expect(screen.queryByText(/No perteneces a este club/)).toBeNull()
  })

  it('a quien no pertenece se le explica', async () => {
    abrir('/clubes/4', luis)
    expect(await screen.findByText(/No perteneces a este club/)).toBeTruthy()
  })

  it.each([
    ['un socio', luis, '/clubes/1/gestion'],
    ['quien administra otro club', ana, '/clubes/4/gestion'],
  ])('%s no entra en la gestión', async (_, usuario, ruta) => {
    abrir(ruta, usuario)
    await titulo('No puedes gestionar este club')
    expect(screen.queryByRole('navigation', { name: 'Dirigir' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Dirigir' })).toBeNull()
  })

  it.each(['/clubes/99', '/clubes/x', '/clubes/0'])('%s no existe', async (ruta) => {
    abrir(ruta)
    await titulo('No encontramos este club')
  })

  it('si la API falla, no se dice que no hay sesión ni que el club no existe', async () => {
    respuestas['GET /api/clubes/1'] = () => [503, { detail: 'PiarApp no está disponible' }]
    abrir('/clubes/1/gestion', ana)
    expect(await screen.findByText('PiarApp no está disponible')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy()
  })
})

describe('elegir club', () => {
  it('con uno solo se va directo', async () => {
    abrir('/gestion', ana)
    await titulo('Nuevo torneo')
    expect(direccion()).toBe('/clubes/1/gestion/torneo/nuevo')
  })

  it('con varios se elige', async () => {
    abrir('/gestion', marta)
    await titulo('¿Qué club quieres gestionar?')
    expect(await enlace('Club de ejemplo')).toBe('/clubes/4/gestion')
  })

  it('a un socio se le explica y se le lleva a su club', async () => {
    abrir('/gestion', luis)
    await titulo('No administras ningún club')
    expect(await enlace('Cerdos Voladores')).toBe('/clubes/1')
  })
})

describe('salir y perder la sesión', () => {
  it('salir quita la gestión y avisa de que PiarApp sigue abierta', async () => {
    abrir('/clubes/1/gestion', ana)
    await titulo('Nuevo torneo')
    fireEvent.click(screen.getByText('Ana García'))
    fireEvent.click(screen.getByRole('button', { name: 'Salir' }))
    expect(await screen.findByText(/Tu sesión de PiarApp sigue abierta/)).toBeTruthy()
    await titulo('Este club aún no ha publicado torneos')
    expect(direccion()).toBe('/clubes/1')
    expect(await screen.findByRole('link', { name: 'Entrar' })).toBeTruthy()
  })

  it('si no se puede salir, se dice y se sigue dentro', async () => {
    respuestas['POST /api/auth/salir'] = () => [500, { detail: 'Ha ocurrido un error.' }]
    abrir('/clubes/1', ana)
    fireEvent.click(await screen.findByText('Ana García'))
    fireEvent.click(screen.getByRole('button', { name: 'Salir' }))
    expect(await screen.findByText('Ha ocurrido un error.')).toBeTruthy()
    expect(screen.getByText('Ana García')).toBeTruthy()
  })

  it('un 401 avisa sin perder la pantalla', async () => {
    abrir('/clubes/1/gestion', ana)
    await titulo('Nuevo torneo')
    respuestas['POST /api/clubes/1/algo'] = () => [401, { detail: 'Tu sesión ha terminado.' }]
    await expect(api.post('/clubes/1/algo')).rejects.toThrow('Tu sesión ha terminado.')
    expect(await enlace('Volver a entrar')).toBe(
      '/api/auth/entrar?volver=%2Fclubes%2F1%2Fgestion%2Ftorneo%2Fnuevo',
    )
    expect(screen.getByRole('heading', { name: 'Nuevo torneo' })).toBeTruthy()
  })
})
