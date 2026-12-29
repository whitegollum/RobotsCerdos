import { useEffect, useRef, useState } from 'react'
import { Confirmar } from '../components/Confirmar'
import { ListaTorneos } from '../components/ListaTorneos'
import { Titulo } from '../components/Titulo'
import { api } from '../lib/api'
import { useAvisar } from '../lib/avisos'
import { useClub } from '../lib/club'
import type { TorneoResumen } from '../lib/cuadro'

export default function GestionFinalizados() {
  const club = useClub()
  const avisar = useAvisar()
  const ruta = `/clubes/${club.id}/torneos`
  const titulo = useRef<HTMLHeadingElement>(null)
  const [elegido, setElegido] = useState<TorneoResumen>()
  const [borrados, setBorrados] = useState(0)

  // El botón que abrió el diálogo desaparece con el torneo
  useEffect(() => {
    if (borrados > 0) titulo.current?.focus()
  }, [borrados])

  return (
    <section className="apartado">
      <Titulo ref={titulo} texto="Torneos finalizados" />
      {/* Tras borrar uno se vuelve a empezar por la primera página */}
      <ListaTorneos
        key={borrados}
        acciones={(torneo) => (
          <button
            type="button"
            className="boton boton-suave"
            aria-label={`Borrar ${torneo.nombre}`}
            onClick={() => {
              setElegido(torneo)
            }}
          >
            Borrar
          </button>
        )}
      />
      {elegido && (
        <Confirmar
          titulo={`¿Borrar ${elegido.nombre}?`}
          accion="Sí, borrar"
          haciendo="Borrando…"
          alConfirmar={async () => {
            await api.delete(`${ruta}/${elegido.id}`)
            avisar(`Torneo borrado: ${elegido.nombre}`)
            setElegido(undefined)
            setBorrados((n) => n + 1)
          }}
          alCerrar={() => {
            setElegido(undefined)
          }}
        >
          <p>Se borrarán el torneo y su cuadro. Los robots se conservan. No se puede deshacer.</p>
        </Confirmar>
      )}
    </section>
  )
}
