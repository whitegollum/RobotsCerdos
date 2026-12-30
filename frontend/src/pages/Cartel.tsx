import { useMemo } from 'react'
import { LogoClub } from '../components/LogoClub'
import { Titulo } from '../components/Titulo'
import { useClub } from '../lib/club'
import { qr } from '../lib/qr'

/** Lo que pide el estándar alrededor del código para que se lea bien. */
const MARGEN = 4

/** Una hoja A4 para el pabellón (HU-4.5). */
export default function Cartel() {
  const club = useClub()
  const direccion = `${window.location.origin}/clubes/${club.id}`
  const { lado, trazo } = useMemo(() => qr(direccion), [direccion])
  const total = lado + 2 * MARGEN
  return (
    <section className="apartado">
      <div className="titulo-torneo no-imprimir">
        <Titulo texto="Cartel con QR" />
        <p className="tenue">Una hoja A4 para que el público siga los torneos desde su móvil.</p>
        <button
          type="button"
          className="boton"
          onClick={() => {
            window.print()
          }}
        >
          Imprimir
        </button>
      </div>
      <div className="cartel">
        <LogoClub url={club.logo_url} />
        <p className="cartel-club">{club.nombre}</p>
        <p>Sigue el torneo en directo desde tu móvil</p>
        <svg
          viewBox={`${-MARGEN} ${-MARGEN} ${total} ${total}`}
          role="img"
          aria-label={`Código QR de ${direccion}`}
          shapeRendering="crispEdges"
        >
          <path d={trazo} />
        </svg>
        <p className="cartel-direccion">{direccion.replace(/^https?:\/\//, '')}</p>
      </div>
    </section>
  )
}
