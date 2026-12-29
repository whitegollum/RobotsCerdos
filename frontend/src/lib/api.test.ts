import { describe, expect, it, vi } from 'vitest'
import { api, ApiError, mensajeDeError } from './api'

const responder = (cuerpo: string | null, estado: number) => {
  const doble = vi.fn<typeof fetch>(() => Promise.resolve(new Response(cuerpo, { status: estado })))
  vi.stubGlobal('fetch', doble)
  return doble
}

const errorDe = async (promesa: Promise<unknown>): Promise<ApiError> => {
  const error: unknown = await promesa.then(
    () => undefined,
    (e: unknown) => e,
  )
  if (!(error instanceof ApiError)) throw new Error('Se esperaba un ApiError')
  return error
}

describe('mensajeDeError', () => {
  it('enseña el texto que envía la API', () => {
    expect(mensajeDeError({ detail: 'El cuadro ha cambiado' }, 409)).toBe('El cuadro ha cambiado')
  })

  it('explica en español qué campo falla', () => {
    const detail = [
      { loc: ['body', 'nombre'], type: 'string_too_long', msg: 'String should have…' },
      { loc: ['body', 'nombre'], type: 'otro_tipo', msg: 'Input should be…' },
    ]
    expect(mensajeDeError({ detail }, 422)).toBe('Nombre: es demasiado largo. Nombre: no es válido')
  })

  it.each([
    [500, 'El servidor ha tenido un problema. Inténtalo de nuevo.'],
    [400, 'No se ha podido completar. Inténtalo de nuevo.'],
  ])('tiene un texto para un %i sin explicación', (estado, texto) => {
    expect(mensajeDeError(null, estado)).toBe(texto)
  })
})

describe('api', () => {
  it('devuelve el JSON y llama bajo /api', async () => {
    const doble = responder('{"estado":"bien"}', 200)
    await expect(api.get('/health')).resolves.toEqual({ estado: 'bien' })
    expect(doble.mock.calls[0]?.[0]).toBe('/api/health')
  })

  it('envía los datos como JSON', async () => {
    const doble = responder('{}', 201)
    await api.post('/robots', { nombre: 'Babe01' })
    expect(doble.mock.calls[0]?.[1]).toMatchObject({
      method: 'POST',
      body: '{"nombre":"Babe01"}',
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it('sube un archivo tal cual, con más tiempo', async () => {
    const doble = responder('{}', 200)
    const limite = vi.spyOn(AbortSignal, 'timeout')
    const foto = new File(['foto'], 'x.jpg', { type: 'image/jpeg' })
    await api.subir('/robots/1/foto', foto)
    expect(doble.mock.calls[0]?.[1]).toMatchObject({
      method: 'PUT',
      body: foto,
      headers: { 'Content-Type': 'image/jpeg' },
    })
    expect(limite).toHaveBeenCalledWith(60_000)
  })

  it('admite respuestas sin contenido', async () => {
    responder(null, 204)
    await expect(api.delete('/robots/1')).resolves.toBeUndefined()
  })

  it('convierte los errores en ApiError con su estado', async () => {
    responder('{"detail":"No encontramos este club"}', 404)
    const error = await errorDe(api.get('/clubes/9'))
    expect([error.estado, error.message]).toEqual([404, 'No encontramos este club'])
  })

  it('no enseña la página de error de un proxy', async () => {
    responder('<html>502 Bad Gateway</html>', 502)
    const error = await errorDe(api.get('/health'))
    expect([error.estado, error.message]).toEqual([
      502,
      'El servidor ha tenido un problema. Inténtalo de nuevo.',
    ])
  })

  it('distingue la falta de conexión', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    const error = await errorDe(api.get('/health'))
    expect([error.estado, error.message]).toEqual([0, 'No hay conexión con el servidor.'])
  })

  it('avisa si se agota el tiempo', async () => {
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort())
    vi.stubGlobal('fetch', (_: string, { signal }: { signal: AbortSignal }) =>
      Promise.reject(signal.reason as Error),
    )
    const error = await errorDe(api.get('/health'))
    expect([error.estado, error.message]).toEqual([
      0,
      'El servidor tarda demasiado en responder. Inténtalo de nuevo.',
    ])
  })
})
