import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useApi } from './useApi'

/** Peticiones que se responden a mano, en el orden que interese. Ignoran la cancelación a propósito. */
let pendientes: { url: string; responder: (cuerpo: unknown, estado?: number) => void }[]

beforeEach(() => {
  pendientes = []
  vi.stubGlobal(
    'fetch',
    (url: string) =>
      new Promise<Response>((resolver) => {
        pendientes.push({
          url,
          responder: (cuerpo, estado = 200) => {
            resolver(new Response(JSON.stringify(cuerpo), { status: estado }))
          },
        })
      }),
  )
})

const responder = (n: number, cuerpo: unknown, estado?: number) =>
  act(async () => {
    const pendiente = pendientes[n]
    if (!pendiente) throw new Error(`No hay petición ${n}`)
    pendiente.responder(cuerpo, estado)
    await new Promise((listo) => setTimeout(listo))
  })

describe('useApi', () => {
  it('pasa de cargando a los datos', async () => {
    const { result } = renderHook(() => useApi<string>('/uno'))
    expect(result.current).toMatchObject({ cargando: true, datos: undefined })
    await responder(0, 'primero')
    expect(result.current).toMatchObject({ cargando: false, datos: 'primero', error: undefined })
  })

  it('descarta la respuesta de una ruta anterior aunque llegue después', async () => {
    const { result, rerender } = renderHook(({ ruta }) => useApi<string>(ruta), {
      initialProps: { ruta: '/uno' },
    })
    rerender({ ruta: '/dos' })
    expect(pendientes.map((p) => p.url)).toEqual(['/api/uno', '/api/dos'])
    await responder(1, 'segundo')
    await responder(0, 'primero, tarde')
    expect(result.current.datos).toBe('segundo')
  })

  it('no enseña los datos de una ruta mientras carga otra', async () => {
    const { result, rerender } = renderHook(({ ruta }) => useApi<string>(ruta), {
      initialProps: { ruta: '/uno' },
    })
    await responder(0, 'primero')
    rerender({ ruta: '/dos' })
    expect(result.current).toMatchObject({ cargando: true, datos: undefined })
  })

  it('conserva los datos si falla una recarga, y se recupera', async () => {
    const { result } = renderHook(() => useApi<string>('/uno'))
    await responder(0, 'primero')
    act(() => {
      result.current.recargar()
    })
    expect(result.current).toMatchObject({ cargando: true, datos: 'primero' })
    await responder(1, { detail: 'No va' }, 503)
    expect(result.current.datos).toBe('primero')
    expect(result.current.error?.message).toBe('No va')
    act(() => {
      result.current.recargar()
    })
    await waitFor(() => {
      expect(pendientes).toHaveLength(3)
    })
    await responder(2, 'tercero')
    expect(result.current).toMatchObject({ datos: 'tercero', error: undefined })
  })
})

describe('sondeo (RF-402)', () => {
  let visible: DocumentVisibilityState

  beforeEach(() => {
    vi.useFakeTimers()
    visible = 'visible'
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visible)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  interface Dato {
    version: number
  }
  const sondear = () =>
    renderHook(() =>
      useApi<Dato>('/uno', { cadaMs: 3000, esAnterior: (a, b) => a.version < b.version }),
    )
  const pasar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
  const llega = async (n: number, version: number, estado?: number) => {
    pendientes[n]?.responder({ version }, estado)
    await pasar(0)
  }
  const cambiaA = (estado: DocumentVisibilityState) => {
    visible = estado
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
  }

  it('pregunta un rato después de cada respuesta, y no antes', async () => {
    const { result } = sondear()
    await pasar(10_000)
    expect(pendientes).toHaveLength(1)
    await llega(0, 1)
    await pasar(2_999)
    expect(pendientes).toHaveLength(1)
    await pasar(1)
    expect(pendientes).toHaveLength(2)
    await llega(1, 2)
    expect(result.current.datos).toEqual({ version: 2 })
    await pasar(3_000)
    expect(pendientes).toHaveLength(3)
  })

  it('descansa con la página oculta y pregunta al volver', async () => {
    sondear()
    await llega(0, 1)
    cambiaA('hidden')
    await pasar(60_000)
    expect(pendientes).toHaveLength(1)
    cambiaA('visible')
    expect(pendientes).toHaveLength(2)
  })

  it('al recuperar la conexión no espera a la petición atascada', async () => {
    const { result } = sondear()
    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    expect(pendientes).toHaveLength(2)
    await llega(1, 5)
    await llega(0, 9)
    expect(result.current.datos).toEqual({ version: 5 })
  })

  it('tras un fallo conserva los datos con su hora, y sigue preguntando', async () => {
    const { result } = sondear()
    await llega(0, 1)
    const { recibido } = result.current
    expect(recibido).toBe(Date.now())
    await pasar(3_000)
    await llega(1, 0, 503)
    expect(result.current).toMatchObject({ datos: { version: 1 }, recibido })
    expect(result.current.error?.estado).toBe(503)
    await pasar(3_000)
    await llega(2, 2)
    expect(result.current).toMatchObject({ datos: { version: 2 }, error: undefined })
    expect(result.current.recibido).toBeGreaterThan(recibido ?? Infinity)
  })

  it('no cambia lo que se acaba de poner por una respuesta que salió antes', async () => {
    const { result } = sondear()
    await llega(0, 1)
    await pasar(3_000)
    act(() => {
      result.current.poner({ version: 2 })
    })
    await llega(1, 1)
    expect(result.current.datos).toEqual({ version: 2 })
    await pasar(3_000)
    await llega(2, 3)
    expect(result.current.datos).toEqual({ version: 3 })
  })

  it('al repetir espera menos que la primera vez', async () => {
    const limite = vi.spyOn(AbortSignal, 'timeout')
    sondear()
    await llega(0, 1)
    await pasar(3_000)
    expect(limite.mock.calls).toEqual([[15_000], [8_000]])
  })

  it('sin pedirlo, no repite', async () => {
    renderHook(() => useApi<Dato>('/uno'))
    await llega(0, 1)
    await pasar(60_000)
    cambiaA('visible')
    expect(pendientes).toHaveLength(1)
  })
})
