import { useState } from 'react'

/** El logo, que viene de PiarApp, o el de la web si no tiene o no llega. El nombre se escribe al lado. */
export function LogoClub({ url }: { url: string | null }) {
  const [fallido, setFallido] = useState<string>()
  return (
    <img
      className="logo"
      src={url && url !== fallido ? url : '/logo.webp'}
      alt=""
      width="56"
      height="56"
      onError={() => {
        if (url) setFallido(url)
      }}
    />
  )
}
