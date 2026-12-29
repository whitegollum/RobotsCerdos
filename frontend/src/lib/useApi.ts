import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from './api'

export interface Recurso<T> {
  /** Se conservan mientras se recarga la misma ruta, para que la pantalla no parpadee. */
  datos: T | undefined
  error: ApiError | undefined
  cargando: boolean
  recargar: () => void
  /** Para lo que devuelve una operación: ahorra volver a pedirlo. No llamar mientras carga. */
  poner: (datos: T) => void
}

interface Resultado<T> {
  ruta: string
  intento: number
  datos?: T
  error?: ApiError
}

/** Única forma de leer de la API en una pantalla (WEB-5). */
export function useApi<T>(ruta: string): Recurso<T> {
  const [intento, setIntento] = useState(0)
  const [resultado, setResultado] = useState<Resultado<T>>()

  useEffect(() => {
    // Al cambiar de ruta o recargar se cancela la petición anterior: su respuesta ya no cuenta
    const control = new AbortController()
    api
      .get<T>(ruta, control.signal)
      .then((datos) => {
        if (!control.signal.aborted) setResultado({ ruta, intento, datos })
      })
      .catch((error: unknown) => {
        if (control.signal.aborted) return
        const visible = error instanceof ApiError ? error : new ApiError('Ha ocurrido un error.', 0)
        setResultado((previo) => ({
          ruta,
          intento,
          error: visible,
          ...(previo?.ruta === ruta && { datos: previo.datos }),
        }))
      })
    return () => {
      control.abort()
    }
  }, [ruta, intento])

  const recargar = useCallback(() => {
    setIntento((n) => n + 1)
  }, [])

  const poner = useCallback(
    (datos: T) => {
      setResultado({ ruta, intento, datos })
    },
    [ruta, intento],
  )

  const deEstaRuta = resultado?.ruta === ruta ? resultado : undefined
  const cargando = deEstaRuta?.intento !== intento
  return {
    datos: deEstaRuta?.datos,
    error: cargando ? undefined : deEstaRuta.error,
    cargando,
    recargar,
    poner,
  }
}
