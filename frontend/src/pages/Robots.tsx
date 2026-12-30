import { Search } from 'lucide-react'
import { useState } from 'react'
import { FotoRobot } from '../components/FotoRobot'
import { MarcadorRobot } from '../components/MarcadorRobot'
import { Titulo } from '../components/Titulo'
import { Carga } from '../components/ui'
import { useClub } from '../lib/club'
import { enOrden, type Robot } from '../lib/robots'
import { contiene } from '../lib/seleccion'
import { useApi } from '../lib/useApi'

/** Los robots del club, para cualquiera. */
export default function Robots() {
  const club = useClub()
  const robots = useApi<Robot[]>(`/clubes/${club.id}/robots`)
  const [busqueda, setBusqueda] = useState('')
  const [abierto, setAbierto] = useState<Robot>()
  return (
    <section className="apartado">
      <Titulo texto="Robots" />
      <Carga recurso={robots} vacio="Este club aún no tiene robots.">
        {(lista) => {
          const visibles = enOrden(lista).filter((r) => contiene(r.nombre, busqueda))
          return (
            <>
              <label className="buscador">
                <Search aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Buscar un robot"
                  placeholder="Buscar un robot"
                  autoComplete="off"
                  value={busqueda}
                  onChange={(e) => {
                    setBusqueda(e.target.value)
                  }}
                />
              </label>
              <p className="tenue" role="status">
                {visibles.length === 0
                  ? 'Ningún robot se llama así.'
                  : visibles.length === 1
                    ? '1 robot'
                    : `${visibles.length} robots`}
              </p>
              {visibles.length === 0 && (
                <button
                  type="button"
                  className="boton boton-suave"
                  onClick={() => {
                    setBusqueda('')
                  }}
                >
                  Verlos todos
                </button>
              )}
              <ul className="robots">
                {visibles.map((robot) => (
                  <li key={robot.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setAbierto(robot)
                      }}
                    >
                      <FotoRobot url={robot.foto_mini_url} dibujo={robot.id} />
                      <span className="nombre">{robot.nombre}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )
        }}
      </Carga>
      {abierto && (
        <MarcadorRobot
          robot={abierto}
          alCerrar={() => {
            setAbierto(undefined)
          }}
        />
      )}
    </section>
  )
}
