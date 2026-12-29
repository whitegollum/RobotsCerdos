import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Confirmar } from '../components/Confirmar'
import { Cuadro, idDeCombate } from '../components/Cuadro'
import { Titulo } from '../components/Titulo'
import { EnVivo } from '../components/EnVivo'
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

  const siguiente = combateEn(torneo, torneo.siguiente)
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
    if (robot.id === combate.ganador_id) return
    if (combate.se_perderian.length > 0) setCorrigiendo({ torneo, combate, robot })
    else void marcar(torneo, combate, robot, false)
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
        <Titulo texto={torneo.nombre} />
        <p className="tenue">
          {torneo.disputados} de {torneo.total} combates disputados
        </p>
        <button
          type="button"
          className={campeon ? 'boton' : 'boton boton-suave'}
          onClick={() => {
            setFinalizando(torneo)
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
    </section>
  )
}
