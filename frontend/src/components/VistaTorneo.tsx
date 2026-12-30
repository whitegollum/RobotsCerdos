import { ChevronRight, Network, Trophy } from 'lucide-react'
import { Fragment } from 'react'
import { Link } from 'react-router'
import { useClub } from '../lib/club'
import {
  campeonDe,
  combateEn,
  enCurso,
  nombreDeRonda,
  participante,
  type Torneo,
} from '../lib/cuadro'
import { fecha } from '../lib/fechas'
import { ArbolEnVivo } from './ArbolEnVivo'
import { FotoRobot } from './FotoRobot'
import { Resultados } from './Resultados'
import { Titulo } from './Titulo'

/** Quién combate ahora y qué ha pasado hasta aquí (HU-6.2). El cuadro está en Combates (D-14). */
export function VistaTorneo({ torneo }: { torneo: Torneo }) {
  const club = useClub()
  return (
    <div className="columnas">
      <section className="apartado">
        <div className="titulo">
          <Titulo texto={torneo.nombre} />
          <Estado torneo={torneo} />
        </div>
        <Destacado torneo={torneo} />
        <Progreso torneo={torneo} />
        {!enCurso(torneo) && <p className="tenue">{celebrado(torneo)}</p>}
      </section>
      <div className="columna">
        <Link className="banner" to={`/clubes/${club.id}/liga`}>
          <Network aria-hidden="true" />
          <span>
            <b>Ver el cuadro completo</b>
            Sigue a cada robot hasta la final
          </span>
          <ChevronRight aria-hidden="true" />
        </Link>
        <Resultados torneo={torneo} />
      </div>
    </div>
  )
}

interface PropsCuadro {
  torneo: Torneo
  recibido?: number | undefined
  /** En Combates. En el histórico, el del torneo. */
  titulo?: string
}

/** Un torneo entero en árbol, en directo o ya terminado. */
export function VistaCuadro({ torneo, recibido, titulo }: PropsCuadro) {
  return (
    <section className="apartado">
      <div className="titulo">
        <Titulo texto={titulo ?? torneo.nombre} />
        <Estado torneo={torneo} />
      </div>
      {titulo && <h2>{torneo.nombre}</h2>}
      {enCurso(torneo) ? (
        <Progreso torneo={torneo} />
      ) : (
        <>
          <p className="tenue">
            {celebrado(torneo)} · {torneo.disputados} de {torneo.total} combates
          </p>
          <Destacado torneo={torneo} />
        </>
      )}
      <ArbolEnVivo torneo={torneo} recibido={recibido} conCabecera={titulo !== undefined} />
    </section>
  )
}

const celebrado = (torneo: Torneo) => `Finalizado, ${fecha(torneo.fecha_creacion)}`

function Estado({ torneo }: { torneo: Torneo }) {
  return enCurso(torneo) ? (
    <span className="marca marca-directo">En directo</span>
  ) : (
    <span className="marca">Terminado</span>
  )
}

/** Cuántos combates van, sin contar los pases de ronda (RF-405). */
export function Progreso({ torneo: { disputados, total } }: { torneo: Torneo }) {
  return (
    <div className="progreso">
      <p>
        {disputados} de {total} combates
      </p>
      <progress value={disputados} max={total} aria-hidden="true" />
    </div>
  )
}

/** Mide siempre lo mismo: al cambiar no mueve lo que se está leyendo (RF-403). */
function Destacado({ torneo }: { torneo: Torneo }) {
  const campeon = campeonDe(torneo)
  const siguiente = combateEn(torneo, torneo.siguiente)
  const rivales = [siguiente?.rival_1_id, siguiente?.rival_2_id].map((id) =>
    participante(torneo, id ?? null),
  )
  return (
    <div className="destacado" role="status">
      {campeon ? (
        <>
          <p className="destacado-titulo">
            <Trophy aria-hidden="true" /> Campeón
          </p>
          <div className="destacado-robot">
            <FotoRobot url={campeon.foto_url} dibujo={campeon.dibujo} urgente />
            <span className="nombre" title={campeon.nombre}>
              {campeon.nombre}
            </span>
          </div>
        </>
      ) : siguiente ? (
        <>
          <p className="destacado-titulo">
            Siguiente combate, {nombreDeRonda(torneo, siguiente).toLowerCase()}
          </p>
          <div className="duelo">
            {rivales.map((robot, i) => (
              <Fragment key={i}>
                {i > 0 && (
                  <span className="contra">
                    <span aria-hidden="true">VS</span>{' '}
                    <span className="solo-lectores">contra</span>{' '}
                  </span>
                )}
                <div className="destacado-robot">
                  <FotoRobot
                    url={robot?.foto_mini_url ?? null}
                    dibujo={robot?.dibujo ?? 0}
                    urgente
                  />
                  <span className="nombre" title={robot?.nombre}>
                    {robot?.nombre}
                  </span>
                </div>
              </Fragment>
            ))}
          </div>
        </>
      ) : (
        <p className="destacado-vacio tenue">Se finalizó sin campeón</p>
      )}
    </div>
  )
}
