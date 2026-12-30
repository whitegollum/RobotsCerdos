import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import type { Usuario } from '../lib/permisos'
import type { Robot } from '../lib/robots'
import { ana } from '../personas'

/** API de mentira con memoria. `fallos` sustituye la respuesta de una operación. */
let quien: Usuario | null
let robots: Robot[]
let fallos: Record<string, [number, string]>
let llamadas: string[]
let marcadores: Record<number, { victorias: number; derrotas: number; titulos: number }>

const RARO = `D'Artagnan <b>&amp;</b> "ñ" 🤖`

beforeEach(() => {
  quien = ana
  robots = [
    {
      id: 1,
      nombre: 'Scorpig',
      foto_url: '/uploads/robots/s.webp',
      foto_mini_url: '/uploads/robots/s-mini.webp',
    },
    { id: 2, nombre: RARO, foto_url: null, foto_mini_url: null },
  ]
  fallos = {}
  llamadas = []
  marcadores = {}
  vi.stubGlobal('fetch', (url: string, { method, body }: { method: string; body?: unknown }) => {
    const [estado, cuerpo] = responder(`${method} ${url}`, body)
    if (method !== 'GET') llamadas.push(`${method} ${url}`)
    return Promise.resolve(
      new Response(estado === 204 ? null : JSON.stringify(cuerpo), { status: estado }),
    )
  })
})

function responder(operacion: string, cuerpo: unknown): [number, unknown] {
  const fallo = fallos[operacion]
  if (fallo) return [fallo[0], { detail: fallo[1] }]
  if (operacion === 'GET /api/auth/sesion') return [200, { usuario: quien, piarapp_url: '' }]
  if (operacion === 'GET /api/clubes/1') return [200, { id: 1, nombre: 'Cerdos', logo_url: null }]
  if (operacion === 'GET /api/clubes/1/robots') return [200, robots]
  const marcador = /^GET .*\/robots\/(\d+)\/marcador$/.exec(operacion)
  if (marcador) {
    return [200, marcadores[Number(marcador[1])] ?? { victorias: 0, derrotas: 0, titulos: 0 }]
  }
  const nombre = () => (JSON.parse(cuerpo as string) as { nombre: string }).nombre
  if (operacion === 'POST /api/clubes/1/robots') {
    const robot = { id: 9, nombre: nombre(), foto_url: null, foto_mini_url: null }
    robots = [...robots, robot]
    return [201, robot]
  }
  const partes = /^(\w+) \/api\/clubes\/1\/robots\/(\d+)(\/foto)?$/.exec(operacion)
  const robot = robots.find((r) => r.id === Number(partes?.[2]))
  if (!partes || !robot) return [404, { detail: 'No encontramos este robot' }]
  if (partes[1] === 'DELETE') {
    robots = robots.filter((r) => r !== robot)
    return [204, null]
  }
  const cambiado = partes[3]
    ? {
        ...robot,
        foto_url: `/uploads/robots/nueva-${robot.id}.webp`,
        foto_mini_url: `/uploads/robots/nueva-${robot.id}-mini.webp`,
      }
    : { ...robot, nombre: nombre() }
  robots = robots.map((r) => (r === robot ? cambiado : r))
  return [200, cambiado]
}

const abrir = (ruta = '/clubes/1/gestion/robots') => {
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  )
  return screen.findByRole('heading', { name: 'Robots' })
}

const boton = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
const escribir = (value: string, dentro = screen.getByRole('main')) => {
  fireEvent.change(within(dentro).getAllByLabelText('Nombre')[0] as HTMLElement, {
    target: { value },
  })
}
const elegir = (etiqueta: string, foto = new File(['x'], 'x.jpg', { type: 'image/jpeg' })) => {
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { files: [foto] } })
}
const editar = async (nombre: string) => {
  const abrirFicha = await screen.findByRole('button', { name: `Editar ${nombre}` })
  abrirFicha.focus()
  fireEvent.click(abrirFicha)
  return screen.getByRole('dialog', { name: nombre })
}
const enLista = async () => {
  await screen.findByRole('button', { name: 'Editar Scorpig' })
  return screen
    .getAllByRole('button', { name: /^Editar / })
    .map((b) => b.getAttribute('aria-label'))
}

describe('lista pública', () => {
  it('se ve sin entrar, en orden y con los nombres tal cual', async () => {
    quien = null
    await abrir('/clubes/1/robots')
    await screen.findByText(RARO)
    const filas = screen.getAllByRole('listitem')
    expect(filas.map((f) => f.textContent)).toEqual([RARO, 'Scorpig'])
    expect(filas.map((f) => f.querySelector('img')?.getAttribute('src'))).toEqual([
      undefined,
      '/uploads/robots/s-mini.webp',
    ])
  })

  it('si una foto no carga se ve el dibujo', async () => {
    await abrir('/clubes/1/robots')
    const fila = (await screen.findByText('Scorpig')).closest('li') as HTMLElement
    fireEvent.error(fila.querySelector('img') as HTMLElement)
    expect(fila.querySelector('img')).toBeNull()
    expect(fila.querySelector('svg')).toBeTruthy()
  })

  it('se busca sin fijarse en tildes ni mayúsculas (RF-613)', async () => {
    robots = [...robots, { id: 3, nombre: 'Trufón', foto_url: null, foto_mini_url: null }]
    await abrir('/clubes/1/robots')
    const buscar = await screen.findByLabelText('Buscar un robot')
    expect(screen.getByText('3 robots')).toBeTruthy()
    fireEvent.change(buscar, { target: { value: 'TRUFON' } })
    expect(screen.getAllByRole('listitem').map((f) => f.textContent)).toEqual(['Trufón'])
    fireEvent.change(buscar, { target: { value: 'zzz' } })
    expect(screen.getByText('Ningún robot se llama así.')).toBeTruthy()
    fireEvent.click(boton('Verlos todos'))
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('la ficha dice lo que ha hecho, o que no ha competido (HU-6.4)', async () => {
    marcadores = { 1: { victorias: 5, derrotas: 1, titulos: 0 } }
    await abrir('/clubes/1/robots')
    fireEvent.click(await screen.findByRole('button', { name: 'Scorpig' }))
    const ficha = screen.getByRole('dialog', { name: 'Scorpig' })
    expect(ficha.querySelector('img')?.getAttribute('src')).toBe('/uploads/robots/s.webp')
    await within(ficha).findByText('Victorias')
    expect([...ficha.querySelectorAll('dl > div')].map((d) => d.textContent)).toEqual([
      'Victorias5',
      'Derrota1',
      'Títulos0',
    ])
    fireEvent.click(boton('Cerrar'))
    fireEvent.click(boton(RARO))
    expect(await screen.findByText('Todavía no ha disputado ningún combate.')).toBeTruthy()
  })

  it('dice que no hay ninguno', async () => {
    robots = []
    await abrir('/clubes/1/robots')
    expect(await screen.findByText('Este club aún no tiene robots.')).toBeTruthy()
  })

  it('no se puede gestionar sin entrar', async () => {
    quien = null
    render(
      <MemoryRouter initialEntries={['/clubes/1/gestion/robots']}>
        <App />
      </MemoryRouter>,
    )
    expect(await screen.findByRole('link', { name: 'Entrar con PiarApp' })).toBeTruthy()
  })
})

describe('añadir', () => {
  it('con foto: se crea, se sube y el formulario queda listo para otro', async () => {
    await abrir()
    escribir('Babe01')
    elegir('Poner foto')
    expect(document.querySelector('form img')?.getAttribute('src')).toBe('blob:vista')
    fireEvent.click(boton('Añadir robot'))
    expect(boton('Añadiendo…').disabled).toBe(true)
    expect(await screen.findByText('Robot añadido: Babe01')).toBeTruthy()
    expect(llamadas).toEqual(['POST /api/clubes/1/robots', 'PUT /api/clubes/1/robots/9/foto'])
    expect(screen.getByLabelText<HTMLInputElement>('Nombre').value).toBe('')
    expect(document.querySelector('form img')).toBeNull()
    expect(await screen.findByRole('button', { name: 'Editar Babe01' })).toBeTruthy()
  })

  it('si el nombre existe se dice y no se pierde lo escrito', async () => {
    fallos['POST /api/clubes/1/robots'] = [409, 'Ya hay un robot que se llama «scorpig»']
    await abrir()
    escribir('scorpig')
    fireEvent.click(boton('Añadir robot'))
    expect((await screen.findByRole('alert')).textContent).toContain('Ya hay un robot')
    expect(screen.getByLabelText<HTMLInputElement>('Nombre').value).toBe('scorpig')
    expect(boton('Añadir robot').disabled).toBe(false)
  })

  it('si solo falla la foto se dice, y se reintenta sin volver a crearlo', async () => {
    fallos['PUT /api/clubes/1/robots/9/foto'] = [503, 'Inténtalo luego.']
    await abrir()
    escribir('Babe01')
    elegir('Poner foto')
    fireEvent.click(boton('Añadir robot'))
    const ficha = await screen.findByRole('dialog', { name: 'Babe01' })
    expect(within(ficha).getByRole('alert').textContent).toBe(
      'Robot añadido, pero sin foto. Inténtalo luego.',
    )
    fallos = {}
    fireEvent.click(boton('Reintentar'))
    expect(await within(ficha).findByText('Foto guardada')).toBeTruthy()
    expect(within(ficha).queryByRole('alert')).toBeNull()
    expect(llamadas.filter((l) => l.startsWith('POST'))).toHaveLength(1)
  })

  it('no sube lo que no es una foto', async () => {
    await abrir()
    elegir('Poner foto', new File(['x'], 'x.heic', { type: 'image/heic' }))
    expect(screen.getByRole('alert').textContent).toContain('no es una foto')
    expect(document.querySelector('form img')).toBeNull()
  })
})

describe('editar', () => {
  it('renombra', async () => {
    await abrir()
    const ficha = await editar('Scorpig')
    expect(boton('Guardar nombre').disabled).toBe(true)
    escribir('Scorpig II', ficha)
    fireEvent.click(boton('Guardar nombre'))
    expect(await screen.findByText('Nombre guardado: Scorpig II')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await screen.findByRole('button', { name: 'Editar Scorpig II' })).toBeTruthy()
  })

  it('la foto nueva se ve al momento', async () => {
    await abrir()
    const ficha = await editar('Scorpig')
    elegir('Cambiar foto')
    expect(await within(ficha).findByText('Foto guardada')).toBeTruthy()
    expect(ficha.querySelector('img')?.getAttribute('src')).toBe('/uploads/robots/nueva-1.webp')
  })

  it('si la foto falla sigue la anterior', async () => {
    fallos['PUT /api/clubes/1/robots/1/foto'] = [400, 'La foto está dañada.']
    await abrir()
    const ficha = await editar('Scorpig')
    elegir('Cambiar foto')
    expect((await within(ficha).findByRole('alert')).textContent).toBe('La foto está dañada.')
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull()
    expect(ficha.querySelector('img')?.getAttribute('src')).toBe('/uploads/robots/s.webp')
  })
})

describe('borrar (RF-209)', () => {
  it('pide confirmación con el nombre, y sin ella no se borra', async () => {
    await abrir()
    await editar(RARO)
    fireEvent.click(boton('Borrar robot'))
    expect(screen.getByRole('dialog', { name: `¿Borrar ${RARO}?` })).toBeTruthy()
    fireEvent.click(boton('No, volver'))
    expect(screen.getByRole('dialog', { name: RARO })).toBeTruthy()
    fireEvent.click(boton('Cerrar'))
    expect(document.activeElement?.getAttribute('aria-label')).toBe(`Editar ${RARO}`)
    expect(llamadas).toEqual([])
    expect(await enLista()).toHaveLength(2)
  })

  it('al confirmar desaparece y se avisa', async () => {
    await abrir()
    await editar(RARO)
    fireEvent.click(boton('Borrar robot'))
    fireEvent.click(boton('Sí, borrar'))
    expect(await screen.findByText(`Robot borrado: ${RARO}`)).toBeTruthy()
    expect(llamadas).toEqual(['DELETE /api/clubes/1/robots/2'])
    await waitFor(async () => {
      expect(await enLista()).toEqual(['Editar Scorpig'])
    })
    expect(document.activeElement?.textContent).toBe('Robots')
  })

  it('si no se puede, lo explica', async () => {
    fallos['DELETE /api/clubes/1/robots/1'] = [400, 'Está en el torneo en directo']
    await abrir()
    await editar('Scorpig')
    fireEvent.click(boton('Borrar robot'))
    fireEvent.click(boton('Sí, borrar'))
    expect((await screen.findByRole('alert')).textContent).toBe('Está en el torneo en directo')
  })
})
