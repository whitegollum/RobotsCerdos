import { useState } from 'react'
import { DibujoRobot } from './DibujoRobot'

interface Props {
  url: string | null
  /** El número del robot, del que sale su dibujo. */
  dibujo: number
  /** Es lo primero que se mira: no espera a estar a la vista. */
  urgente?: boolean
}

/** La foto, o el dibujo del robot si no tiene o no se puede cargar. Su nombre se escribe al lado. */
export function FotoRobot({ url, dibujo, urgente = false }: Props) {
  const [fallida, setFallida] = useState<string>()
  return (
    <span className="foto">
      {url && url !== fallida ? (
        <img
          src={url}
          alt=""
          loading={urgente ? 'eager' : 'lazy'}
          fetchPriority={urgente ? 'high' : 'auto'}
          onError={() => {
            setFallida(url)
          }}
        />
      ) : (
        <DibujoRobot numero={dibujo} />
      )}
    </span>
  )
}
