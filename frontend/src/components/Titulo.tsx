import { useEffect } from 'react'
import type { Ref } from 'react'
import { useOutletContext } from 'react-router'
import type { Club } from '../lib/club'

/** El título de la pantalla, que también da nombre a la pestaña. */
export function Titulo({ texto, ref }: { texto: string; ref?: Ref<HTMLHeadingElement> }) {
  const club = useOutletContext<Club | undefined>()
  const lugar = club?.nombre ?? 'Robots Cerdos Voladores'

  useEffect(() => {
    document.title = `${texto} · ${lugar}`
  }, [texto, lugar])

  return (
    // Con «ref» puede recibir el foco
    <h1 ref={ref} tabIndex={ref ? -1 : undefined}>
      {texto}
    </h1>
  )
}
