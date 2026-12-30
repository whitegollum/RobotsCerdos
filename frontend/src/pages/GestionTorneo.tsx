import { X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Confirmar } from '../components/Confirmar'
import { Cuadro } from '../components/Cuadro'
import { ElegirGanador, queToca } from '../components/ElegirGanador'
import { Titulo } from '../components/Titulo'
import { EnVivo } from '../components/EnVivo'
import { Progreso } from '../components/VistaTorneo'
import { api, mensajeDe } from '../lib/api'
import { useAvisar } from '../lib/avisos'
import { useClub } from '../lib/club'
import {
  campeonDe,
  quedan,
  resultadosPerdidos,
  type Combate,
  type Participante,
  type Torneo,
} from '../lib/cuadro'
import { useDirecto } from '../lib/directo'

export default function GestionTorneo() {
  const club = useClub()
  const recurso = useDirecto(club.id)
  return (
    <EnVivo recurso={recurso}>
      {(torneo) =>
        torneo ? (
          <Dirigir
            key={torneo.id}
            torneo={torneo}
            recargar={recurso.recargar}
            alCambiar={recurso.poner}
          />
        ) : (
          <section className="tarjeta">
            <Titulo texto="No hay ningún torneo en directo" />
            <Link className="boton" to="nuevo">
              Nuevo torneo
            </Link>
          </section>
        )
      }
    </EnVivo>
  )
}

interface Props {
  torneo: Torneo
  recargar: () => void
  alCambiar: (torneo: Torneo) => void
}

function Dirigir({ torneo, recargar, alCambiar }: Props) {
  const club = useClub()
  const avisar = useAvisar()
  const navegar = useNavigate()
  const ruta = `/clubes/${club.id}/torneos/${torneo.id}`
  // Con el torneo tal como estaba al preguntar: si otra persona lo cambia mientras se decide, la API
  // rechaza la versión y no se confirma algo distinto de lo leído
  const [corrigiendo, setCorrigiendo] = useState<{
    torneo: Torneo
    combate: Combate
    robot: Participante
  }>()
  const [finalizando, setFinalizando] = useState<Torneo>()
  const [error, setError] = useState<string>()
  const [anuncio, setAnuncio] = useState('')
  // Una referencia, porque la segunda pulsación puede llegar antes de volver a pintar
  const enviando = useRef(false)

  const campeon = campeonDe(torneo)?.nombre

  const marcar = async (
    { version }: Torneo,
    combate: Combate,
    robot: Participante,
    confirmado: boolean,
  ) => {
    if (enviando.current) return
    enviando.current = true
    setError(undefined)
    try {
      const nuevo = await api.post<Torneo>(`${ruta}/marcar`, {
        ronda: combate.ronda,
        posicion: combate.posicion,
        ganador_id: robot.id,
        version,
        confirmado,
      })
      alCambiar(nuevo)
      const gana = campeonDe(nuevo)?.nombre
      // Solo para quien no ve la pantalla, donde ya está destacado
      setAnuncio(gana && !campeon ? `¡${gana} gana el torneo!` : `Ganador: ${robot.nombre}`)
    } catch (fallo) {
      // Puede que se guardara y se perdiera la respuesta, o que lo cambiara otra persona
      setError(mensajeDe(fallo))
      recargar()
    } finally {
      enviando.current = false
    }
  }

  const elegir = (combate: Combate, robot: Participante) => {
    if (robot.id === combate.ganador_id) return
    if (combate.se_perderian.length > 0) setCorrigiendo({ torneo, combate, robot })
    else void marcar(torneo, combate, robot, false)
  }

  return (
    <>
      <section className="apartado">
        <div className="titulo">
          <Titulo texto={torneo.nombre} />
          <span className="marca marca-directo">En directo</span>
        </div>
        <p>{queToca(torneo)}</p>
        <ElegirGanador torneo={torneo} alElegir={elegir} />
        <Progreso torneo={torneo} />
        <button
          type="button"
          className={campeon ? 'boton' : 'boton boton-suave'}
          onClick={() => {
            setFinalizando(torneo)
          }}
        >
          Finalizar torneo
        </button>
      </section>
      <p className="solo-lectores" role="status">
        {anuncio}
      </p>
      <section className="apartado">
        <h2>Corregir o adelantar un combate</h2>
        <p className="tenue">Toca en el cuadro al robot que ganó.</p>
        <Cuadro torneo={torneo} alElegir={elegir} />
      </section>
      {/* Fijo: se ve también al corregir abajo, y no mueve los botones */}
      <div className="fallo-fijo">
        {error && (
          <div>
            <p role="alert">{error}</p>
            <button
              type="button"
              className="boton-icono"
              aria-label="Cerrar aviso"
              onClick={() => {
                setError(undefined)
              }}
            >
              <X aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      {corrigiendo && (
        <Confirmar
          titulo={`¿Dar por ganador a ${corrigiendo.robot.nombre}?`}
          accion="Sí, corregir"
          haciendo="Corrigiendo…"
          alConfirmar={async () => {
            await marcar(corrigiendo.torneo, corrigiendo.combate, corrigiendo.robot, true)
            setCorrigiendo(undefined)
          }}
          alCerrar={() => {
            setCorrigiendo(undefined)
          }}
        >
          <p>Se perderán estos resultados, y habrá que volver a disputarlos:</p>
          <ul className="perdidos">
            {resultadosPerdidos(corrigiendo.torneo, corrigiendo.combate).map((texto) => (
              <li key={texto}>{texto}</li>
            ))}
          </ul>
        </Confirmar>
      )}
      {finalizando && (
        <Confirmar
          titulo={`¿Finalizar ${torneo.nombre}?`}
          accion="Sí, finalizar"
          haciendo="Finalizando…"
          alConfirmar={async () => {
            try {
              await api.post<Torneo>(`${ruta}/finalizar`, { version: finalizando.version })
            } catch (fallo) {
              setFinalizando(undefined)
              setError(mensajeDe(fallo))
              recargar()
              return
            }
            avisar(`Torneo finalizado: ${torneo.nombre}`)
            await navegar(`/clubes/${club.id}/gestion/torneo/nuevo`)
          }}
          alCerrar={() => {
            setFinalizando(undefined)
          }}
        >
          <p>
            {campeonDe(finalizando)
              ? `Campeón: ${campeonDe(finalizando)?.nombre}.`
              : `${quedan(finalizando.total - finalizando.disputados)}. El torneo se quedará sin campeón.`}
          </p>
          <p>Ya no se podrá cambiar nada.</p>
        </Confirmar>
      )}
    </>
  )
}
