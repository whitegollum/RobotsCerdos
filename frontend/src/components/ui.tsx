import { CircleAlert, LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Recurso } from '../lib/useApi'

export function Cargando() {
  return (
    <p className="estado" role="status">
      <LoaderCircle className="gira" aria-hidden="true" /> Cargando…
    </p>
  )
}

export function Fallo({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <div className="estado" role="alert">
      <CircleAlert aria-hidden="true" />
      <p>{mensaje}</p>
      <button type="button" className="boton" onClick={reintentar}>
        Reintentar
      </button>
    </div>
  )
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="estado">{children}</p>
}

interface Props<T> {
  recurso: Recurso<T>
  /** Qué decir cuando la lista llega vacía. */
  vacio?: ReactNode
  children: (datos: T) => ReactNode
}

/** Resuelve los cuatro estados de toda pantalla con datos (WEB-6). */
export function Carga<T>({ recurso, vacio, children }: Props<T>) {
  const { datos, error, recargar } = recurso
  if (datos === undefined) {
    return error ? <Fallo mensaje={error.message} reintentar={recargar} /> : <Cargando />
  }
  return (
    <>
      {error && <Fallo mensaje={error.message} reintentar={recargar} />}
      {Array.isArray(datos) && datos.length === 0 && vacio !== undefined ? (
        <Vacio>{vacio}</Vacio>
      ) : (
        children(datos)
      )}
    </>
  )
}
