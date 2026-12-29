import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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
