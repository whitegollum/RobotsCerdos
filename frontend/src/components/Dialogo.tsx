import { X } from 'lucide-react'
import { useId, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'

interface Props {
  titulo: string
  /** Mientras se guarda algo no se puede cerrar. */
  ocupado?: boolean
  alCerrar: () => void
  children: ReactNode
}

/** Está abierto mientras se pinta. El navegador se ocupa del foco y de la tecla Escape. */
export function Dialogo({ titulo, ocupado = false, alCerrar, children }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const id = useId()

  // Antes de que React lo quite de la página: así el foco vuelve a quien lo abrió
  useLayoutEffect(() => {
    const elemento = dialogo.current
    elemento?.showModal()
    return () => {
      elemento?.close()
    }
  }, [])

  return (
    <dialog
      ref={dialogo}
      aria-labelledby={id}
      onCancel={(e) => {
        // También llega aquí el «cancelar» del selector de archivos, que no es para el diálogo
        if (e.target !== e.currentTarget) return
        e.preventDefault()
        if (!ocupado) alCerrar()
      }}
      onClose={(e) => {
        // Chrome cierra a la segunda pulsación de Escape aunque se le pida que no
        if (e.target === e.currentTarget && !e.currentTarget.open) alCerrar()
      }}
    >
      <div className="dialogo-titulo">
        <h2 id={id}>{titulo}</h2>
        <button
          type="button"
          className="boton-icono"
          aria-label="Cerrar"
          disabled={ocupado}
          onClick={alCerrar}
        >
          <X aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  )
}
