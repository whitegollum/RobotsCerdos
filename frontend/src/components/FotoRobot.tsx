import { Bot } from 'lucide-react'
import { useState } from 'react'

/** La foto, o el dibujo de un robot si no tiene o no se puede cargar. Su nombre se escribe al lado. */
export function FotoRobot({ url }: { url: string | null }) {
  const [fallida, setFallida] = useState<string>()
  return (
    <span className="foto">
      {url && url !== fallida ? (
        <img
          src={url}
          alt=""
          loading="lazy"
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
