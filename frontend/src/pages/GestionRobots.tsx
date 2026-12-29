import { useEffect, useRef, useState } from 'react'
import type { SyntheticEvent } from 'react'
import { Link } from 'react-router'
import { ElegirFoto } from '../components/ElegirFoto'
import { FichaRobot } from '../components/FichaRobot'
import { FotoRobot } from '../components/FotoRobot'
import { Carga } from '../components/ui'
import { api, esPasajero, mensajeDe } from '../lib/api'
import { useAvisar } from '../lib/avisos'
import { useClub } from '../lib/club'
import { enOrden, motivoDeRechazo, type Robot } from '../lib/robots'
import { useApi } from '../lib/useApi'

interface FotoSinSubir {
  /** Solo si tiene sentido volver a intentarlo. */
  foto: File | undefined
  motivo: string
}

export default function GestionRobots() {
  const club = useClub()
  const ruta = `/clubes/${club.id}/robots`
  const robots = useApi<Robot[]>(ruta)
  const avisar = useAvisar()
  const titulo = useRef<HTMLHeadingElement>(null)
  // sinSubir: la foto que falló al añadirlo, para reintentar desde su ficha
  const [abierto, setAbierto] = useState<{ robot: Robot; sinSubir?: FotoSinSubir }>()

  const [borrados, setBorrados] = useState(0)

  // El foco vuelve al botón que abrió la ficha, pero ese desaparece con el robot
  useEffect(() => {
    if (borrados > 0) titulo.current?.focus()
  }, [borrados])

  const cerrar = () => {
    setAbierto(undefined)
  }

  return (
    <section className="apartado">
      <p>
        <Link to="..">Volver a la gestión</Link>
      </p>
      <h1 ref={titulo} tabIndex={-1}>
        Robots
      </h1>
      <Anadir
        ruta={ruta}
        alAnadir={(robot, sinSubir) => {
          robots.recargar()
          if (sinSubir) setAbierto({ robot, sinSubir })
          else avisar(`Robot añadido: ${robot.nombre}`)
        }}
      />
      <Carga recurso={robots} vacio="Aún no hay robots. Añade el primero.">
        {(lista) => (
          <ul className="lista">
            {enOrden(lista).map((robot) => (
              <li key={robot.id} className="fila">
                <FotoRobot url={robot.foto_url} />
                <span className="nombre">{robot.nombre}</span>
                <button
                  type="button"
                  className="boton boton-suave"
                  aria-label={`Editar ${robot.nombre}`}
                  onClick={() => {
                    setAbierto({ robot })
                  }}
                >
                  Editar
                </button>
              </li>
            ))}
          </ul>
        )}
      </Carga>
      {abierto && (
        <FichaRobot
          key={abierto.robot.id}
          ruta={`${ruta}/${abierto.robot.id}`}
          robot={abierto.robot}
          sinSubir={abierto.sinSubir}
          alCambiar={(robot) => {
            setAbierto({ robot })
            robots.recargar()
          }}
          alRenombrar={(robot) => {
            cerrar()
            robots.recargar()
            avisar(`Nombre guardado: ${robot.nombre}`)
          }}
          alBorrar={() => {
            cerrar()
            robots.recargar()
            avisar(`Robot borrado: ${abierto.robot.nombre}`)
            setBorrados((n) => n + 1)
          }}
          alCerrar={cerrar}
        />
      )}
    </section>
  )
}

interface PropsAnadir {
  ruta: string
  alAnadir: (robot: Robot, sinSubir?: FotoSinSubir) => void
}

function Anadir({ ruta, alAnadir }: PropsAnadir) {
  const [nombre, setNombre] = useState('')
  const [elegida, setElegida] = useState<{ foto: File; vista: string }>()
  const [error, setError] = useState<string>()
  const [guardando, setGuardando] = useState(false)

  const elegir = (foto: File) => {
    const motivo = motivoDeRechazo(foto)
    setError(motivo ?? undefined)
    if (motivo) return
    if (elegida) URL.revokeObjectURL(elegida.vista)
    setElegida({ foto, vista: URL.createObjectURL(foto) })
  }

  const enviar = async (e: SyntheticEvent) => {
    e.preventDefault()
    setGuardando(true)
    setError(undefined)
    try {
      const robot = await api.post<Robot>(ruta, { nombre })
      let sinSubir: FotoSinSubir | undefined
      if (elegida) {
        try {
          await api.subir<Robot>(`${ruta}/${robot.id}/foto`, elegida.foto)
        } catch (fallo) {
          sinSubir = {
            foto: esPasajero(fallo) ? elegida.foto : undefined,
            motivo: mensajeDe(fallo),
          }
        }
        URL.revokeObjectURL(elegida.vista)
      }
      setNombre('')
      setElegida(undefined)
      alAnadir(robot, sinSubir)
    } catch (fallo) {
      setError(mensajeDe(fallo))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form className="tarjeta" onSubmit={(e) => void enviar(e)}>
      <h2>Añadir un robot</h2>
      <label className="campo">
        Nombre
        <input
          type="text"
          value={nombre}
          required
          autoComplete="off"
          onChange={(e) => {
            setNombre(e.target.value)
          }}
        />
      </label>
      <div className="acciones">
        {elegida && <FotoRobot url={elegida.vista} />}
        <ElegirFoto deshabilitado={guardando} alElegir={elegir}>
          {elegida ? 'Cambiar foto' : 'Poner foto'}
        </ElegirFoto>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="boton" disabled={guardando}>
        {guardando ? 'Añadiendo…' : 'Añadir robot'}
      </button>
    </form>
  )
}
