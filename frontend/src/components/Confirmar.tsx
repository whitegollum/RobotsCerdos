import { useState } from 'react'
import type { ReactNode } from 'react'
import { mensajeDe } from '../lib/api'
import { Dialogo } from './Dialogo'

interface Props {
  titulo: string
  /** Lo que se pierde. */
  children: ReactNode
  accion: string
  haciendo: string
  /** Si falla, se explica aquí y se puede repetir. */
  alConfirmar: () => Promise<void>
  alCerrar: () => void
}

/** Antes de algo que no se puede deshacer (WEB-7). */
export function Confirmar({ titulo, children, accion, haciendo, alConfirmar, alCerrar }: Props) {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string>()

  const confirmar = async () => {
    setOcupado(true)
    setError(undefined)
    try {
      await alConfirmar()
    } catch (fallo) {
      setError(mensajeDe(fallo))
      setOcupado(false)
    }
  }

  return (
    <Dialogo titulo={titulo} ocupado={ocupado} alCerrar={alCerrar}>
      {children}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="acciones">
        <button type="button" className="boton boton-suave" disabled={ocupado} onClick={alCerrar}>
          No, volver
        </button>
        <button
          type="button"
          className="boton boton-peligro"
          disabled={ocupado}
          onClick={() => void confirmar()}
        >
          {ocupado ? haciendo : accion}
        </button>
      </div>
    </Dialogo>
  )
}
