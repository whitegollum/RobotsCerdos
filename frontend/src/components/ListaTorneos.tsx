import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useClub } from '../lib/club'
import type { TorneoResumen } from '../lib/cuadro'
import { fecha } from '../lib/fechas'
import { useApi } from '../lib/useApi'
import { Carga } from './ui'

const POR_PAGINA = 20

interface Props {
  antesDe?: number
  /** Lo que se puede hacer con cada uno, además de verlo. */
  acciones?: (torneo: TorneoResumen) => ReactNode
}

/** Los finalizados del club, del más reciente al más antiguo: una página y, si se piden, las siguientes. */
export function ListaTorneos({ antesDe, acciones }: Props) {
  const club = useClub()
  const desde = antesDe === undefined ? '' : `&antes_de=${antesDe}`
  const recurso = useApi<TorneoResumen[]>(`/clubes/${club.id}/torneos?limite=${POR_PAGINA}${desde}`)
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
                <ResumenTorneo torneo={torneo} />
                {acciones?.(torneo)}
              </li>
            ))}
          </ul>
        )}
      </Carga>
      {ultimo &&
        (mas ? (
          <ListaTorneos antesDe={ultimo.id} {...(acciones && { acciones })} />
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

/** Va dentro de una «fila», que se puede pulsar entera. */
export function ResumenTorneo({ torneo }: { torneo: TorneoResumen }) {
  const club = useClub()
  return (
    <div className="nombre">
      <Link to={`/clubes/${club.id}/historico/${torneo.id}`}>{torneo.nombre}</Link>
      <p className="tenue">
        {fecha(torneo.fecha_creacion)} ·{' '}
        {torneo.campeon ? `Campeón: ${torneo.campeon}` : 'Sin campeón'}
      </p>
    </div>
  )
}
