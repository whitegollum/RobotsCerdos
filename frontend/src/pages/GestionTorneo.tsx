import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Confirmar } from '../components/Confirmar'
import { Cuadro, idDeCombate } from '../components/Cuadro'
import { Carga } from '../components/ui'
import { api, mensajeDe } from '../lib/api'
import { useAvisar } from '../lib/avisos'
import { useClub } from '../lib/club'
import {
  campeonDe,
  combateEn,
  enfrentamiento,
  quedan,
  resultadosPerdidos,
  type Combate,
  type Participante,
  type Torneo,
} from '../lib/cuadro'
import { useApi } from '../lib/useApi'

export default function GestionTorneo() {
  const club = useClub()
  const recurso = useApi<Torneo | null>(`/clubes/${club.id}/torneos/en-directo`)
  return (
    <Carga recurso={recurso}>
      {(torneo) =>
        torneo ? (
          <Dirigir
            key={torneo.id}
            torneo={torneo}
            cargando={recurso.cargando}
            recargar={recurso.recargar}
            alCambiar={recurso.poner}
          />
        ) : (
          <section className="tarjeta">
            <h1>No hay ningún torneo en directo</h1>
            <Link className="boton" to="nuevo">
              Nuevo torneo
            </Link>
          </section>
        )
      }
    </Carga>
  )
}

interface Props {
  torneo: Torneo
  cargando: boolean
  recargar: () => void
  alCambiar: (torneo: Torneo) => void
}

function Dirigir({ torneo, cargando, recargar, alCambiar }: Props) {
  const club = useClub()
  const avisar = useAvisar()
  const navegar = useNavigate()
  const ruta = `/clubes/${club.id}/torneos/${torneo.id}`
  const [corrigiendo, setCorrigiendo] = useState<{ combate: Combate; robot: Participante }>()
  const [finalizando, setFinalizando] = useState(false)
  const [error, setError] = useState<string>()
  const [anuncio, setAnuncio] = useState('')
  // Una referencia, porque la segunda pulsación puede llegar antes de volver a pintar
  const enviando = useRef(false)

  const siguiente = combateEn(torneo, torneo.siguiente)
  const campeon = campeonDe(torneo)

  const marcar = async (combate: Combate, robot: Participante, confirmado: boolean) => {
    if (enviando.current) return
    enviando.current = true
    setError(undefined)
    try {
      const nuevo = await api.post<Torneo>(`${ruta}/marcar`, {
        ronda: combate.ronda,
        posicion: combate.posicion,
        ganador_id: robot.id,
        version: torneo.version,
        confirmado,
      })
      alCambiar(nuevo)
      const gana = campeonDe(nuevo)
      if (gana && !campeon) avisar(`¡${gana} gana el torneo!`)
      else setAnuncio(`Ganador: ${robot.nombre}`)
    } catch (fallo) {
      // Puede que se guardara y se perdiera la respuesta, o que lo cambiara otra persona
      setError(mensajeDe(fallo))
      recargar()
    } finally {
      enviando.current = false
    }
  }

  const elegir = (combate: Combate, robot: Participante) => {
    if (cargando || robot.id === combate.ganador_id) return
    if (combate.se_perderian.length > 0) setCorrigiendo({ combate, robot })
    else void marcar(combate, robot, false)
  }

  const irAlSiguiente = () => {
    if (!siguiente) return
    const sitio = document.getElementById(idDeCombate(siguiente))
    sitio?.focus({ preventScroll: true })
    sitio?.scrollIntoView({ block: 'center' })
  }

  return (
    <section className="apartado">
      <div className="titulo-torneo">
        <h1>{torneo.nombre}</h1>
        <p className="tenue">
          {torneo.disputados} de {torneo.total} combates disputados
        </p>
        <button
          type="button"
          className={campeon ? 'boton' : 'boton boton-suave'}
          onClick={() => {
            setFinalizando(true)
          }}
        >
          Finalizar torneo
        </button>
      </div>
      {/* Siempre ocupa lo mismo: al marcar, el cuadro no se mueve bajo el dedo */}
      <div className="barra">
        {siguiente ? (
          <button type="button" className="boton-barra" onClick={irAlSiguiente}>
            Siguiente: {enfrentamiento(torneo, siguiente)}
          </button>
        ) : (
          <p className="boton-barra">Campeón: {campeon}</p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
      <p className="solo-lectores" role="status">
        {anuncio}
      </p>
      <Cuadro torneo={torneo} alElegir={elegir} />
      {corrigiendo && (
        <Confirmar
          titulo={`¿Dar por ganador a ${corrigiendo.robot.nombre}?`}
          accion="Sí, corregir"
          haciendo="Corrigiendo…"
          alConfirmar={async () => {
            await marcar(corrigiendo.combate, corrigiendo.robot, true)
            setCorrigiendo(undefined)
          }}
          alCerrar={() => {
            setCorrigiendo(undefined)
          }}
        >
          <p>Se perderán estos resultados, y habrá que volver a disputarlos:</p>
          <ul className="perdidos">
            {resultadosPerdidos(torneo, corrigiendo.combate).map((texto) => (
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
              await api.post<Torneo>(`${ruta}/finalizar`, { version: torneo.version })
            } catch (fallo) {
              recargar()
              throw fallo
            }
            avisar(`Torneo finalizado: ${torneo.nombre}`)
            await navegar(`/clubes/${club.id}/gestion/torneo/nuevo`)
          }}
          alCerrar={() => {
            setFinalizando(false)
          }}
        >
          <p>
            {campeon
              ? `Campeón: ${campeon}.`
              : `${quedan(torneo.total - torneo.disputados)}. El torneo se quedará sin campeón.`}
          </p>
          <p>Ya no se podrá cambiar nada.</p>
        </Confirmar>
      )}
    </section>
  )
}
