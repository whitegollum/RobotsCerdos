import { useEffect, useRef, useState } from 'react'
import { Confirmar } from '../components/Confirmar'
import { Carga } from '../components/ui'
import { api } from '../lib/api'
import { useAvisar } from '../lib/avisos'
import { useClub } from '../lib/club'
import type { TorneoResumen } from '../lib/cuadro'
import { fecha } from '../lib/fechas'
import { useApi } from '../lib/useApi'

const POR_PAGINA = 20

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
      <h1 ref={titulo} tabIndex={-1}>
        Torneos finalizados
      </h1>
      {/* Tras borrar uno se vuelve a empezar por la primera página */}
      <Pagina key={borrados} ruta={ruta} alElegir={setElegido} />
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

interface PropsPagina {
  ruta: string
  antesDe?: number
  alElegir: (torneo: TorneoResumen) => void
}

/** Una página y, si se pide, las siguientes. */
function Pagina({ ruta, antesDe, alElegir }: PropsPagina) {
  const desde = antesDe === undefined ? '' : `&antes_de=${antesDe}`
  const recurso = useApi<TorneoResumen[]>(`${ruta}?limite=${POR_PAGINA}${desde}`)
  const [mas, setMas] = useState(false)
  const ultimo = recurso.datos?.length === POR_PAGINA ? recurso.datos.at(-1) : undefined
  return (
    <>
      <Carga
        recurso={recurso}
        vacio={antesDe === undefined ? 'Aún no se ha finalizado ningún torneo.' : 'No hay más.'}
      >
        {(torneos) => (
          <ul className="lista">
            {torneos.map((torneo) => (
              <li key={torneo.id} className="fila">
                <div className="nombre">
                  {torneo.nombre}
                  <p className="tenue">
                    {fecha(torneo.fecha_creacion)} ·{' '}
                    {torneo.campeon ? `Campeón: ${torneo.campeon}` : 'Sin campeón'}
                  </p>
                </div>
                <button
                  type="button"
                  className="boton boton-suave"
                  aria-label={`Borrar ${torneo.nombre}`}
                  onClick={() => {
                    alElegir(torneo)
                  }}
                >
                  Borrar
                </button>
              </li>
            ))}
          </ul>
        )}
      </Carga>
      {ultimo &&
        (mas ? (
          <Pagina ruta={ruta} antesDe={ultimo.id} alElegir={alElegir} />
        ) : (
          <button
            type="button"
            className="boton boton-suave"
            onClick={() => {
              setMas(true)
            }}
          >
            Ver más
          </button>
        ))}
    </>
  )
}
