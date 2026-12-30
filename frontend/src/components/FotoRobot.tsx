import { Bot } from 'lucide-react'
import { useState } from 'react'

interface Props {
  url: string | null
  /** Es lo primero que se mira: no espera a estar a la vista. */
  urgente?: boolean
}

/** La foto, o el dibujo de un robot si no tiene o no se puede cargar. Su nombre se escribe al lado. */
export function FotoRobot({ url, urgente = false }: Props) {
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
        <Bot aria-hidden="true" />
      )}
    </span>
  )
}
