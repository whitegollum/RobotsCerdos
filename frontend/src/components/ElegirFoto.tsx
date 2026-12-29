import { Camera } from 'lucide-react'
import { ACEPTA } from '../lib/robots'

interface Props {
  children: string
  deshabilitado: boolean
  alElegir: (foto: File) => void
}

/** Botón que abre la cámara o la galería, a elección de quien lo pulsa. */
export function ElegirFoto({ children, deshabilitado, alElegir }: Props) {
  return (
    <label className="boton boton-suave">
      <Camera aria-hidden="true" />
      {children}
      <input
        type="file"
        className="oculto"
        accept={ACEPTA}
        disabled={deshabilitado}
        onChange={(e) => {
          const foto = e.target.files?.[0]
          // Vacío otra vez: si no, elegir la misma foto después de un fallo no haría nada
          e.target.value = ''
          if (foto) alElegir(foto)
        }}
      />
    </label>
  )
}
