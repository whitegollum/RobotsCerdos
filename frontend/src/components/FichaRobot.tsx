import { useState } from 'react'
import type { SyntheticEvent } from 'react'
import { api, esPasajero, mensajeDe } from '../lib/api'
import { motivoDeRechazo, type Robot } from '../lib/robots'
import { Dialogo } from './Dialogo'
import { ElegirFoto } from './ElegirFoto'
import { FotoRobot } from './FotoRobot'

interface Props {
  ruta: string
  robot: Robot
  /** Acaba de añadirse, pero esta foto no se pudo subir. */
  sinSubir?: { foto: File | undefined; motivo: string } | undefined
  alCambiar: (robot: Robot) => void
  alRenombrar: (robot: Robot) => void
  alBorrar: () => void
  alCerrar: () => void
}

type Accion = 'foto' | 'nombre' | 'borrar'

/** Cambiar la foto o el nombre de un robot, o borrarlo. */
export function FichaRobot(props: Props) {
  const { ruta, robot, sinSubir, alCambiar, alRenombrar, alBorrar, alCerrar } = props
  const [nombre, setNombre] = useState(robot.nombre)
  const [confirmando, setConfirmando] = useState(false)
  const [haciendo, setHaciendo] = useState<Accion>()
  const [fotoFallida, setFotoFallida] = useState(sinSubir?.foto)
  const [error, setError] = useState(sinSubir && `Robot añadido, pero sin foto. ${sinSubir.motivo}`)
  const [hecho, setHecho] = useState<string>()

  const hacer = async (accion: Accion, tarea: () => Promise<void>) => {
    setHaciendo(accion)
    setError(undefined)
    setHecho(undefined)
    try {
      await tarea()
    } catch (fallo) {
      setError(mensajeDe(fallo))
    } finally {
      setHaciendo(undefined)
    }
  }

  const subir = (foto: File) => {
    const motivo = motivoDeRechazo(foto)
    if (motivo) {
      setError(motivo)
      return
    }
    setFotoFallida(undefined)
    void hacer('foto', async () => {
      try {
        alCambiar(await api.subir<Robot>(`${ruta}/foto`, foto))
      } catch (fallo) {
        if (esPasajero(fallo)) setFotoFallida(foto)
        throw fallo
      }
      setHecho('Foto guardada')
    })
  }

  const renombrar = (e: SyntheticEvent) => {
    e.preventDefault()
    void hacer('nombre', async () => {
      alRenombrar(await api.patch<Robot>(ruta, { nombre }))
    })
  }

  const borrar = () => {
    void hacer('borrar', async () => {
      await api.delete(ruta)
      alBorrar()
    })
  }

  const ocupado = haciendo !== undefined
  const mensajes = (
    <>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p role="status">{haciendo === 'foto' ? 'Subiendo la foto…' : hecho}</p>
    </>
  )

  if (confirmando) {
    return (
      <Dialogo
        key="borrar"
        titulo={`¿Borrar ${robot.nombre}?`}
        ocupado={ocupado}
        alCerrar={alCerrar}
      >
        <p>Se borrarán su ficha y su foto. No se puede deshacer.</p>
        {mensajes}
        <div className="acciones">
          <button
            type="button"
            className="boton boton-suave"
            disabled={ocupado}
            onClick={() => {
              setError(undefined)
              setConfirmando(false)
            }}
          >
            No, volver
          </button>
          <button type="button" className="boton boton-peligro" disabled={ocupado} onClick={borrar}>
            {ocupado ? 'Borrando…' : 'Sí, borrar'}
          </button>
        </div>
      </Dialogo>
    )
  }

  return (
    <Dialogo key="editar" titulo={robot.nombre} ocupado={ocupado} alCerrar={alCerrar}>
      <div className="ficha-foto">
        <FotoRobot url={robot.foto_url} dibujo={robot.id} />
        <div className="acciones">
          <ElegirFoto deshabilitado={ocupado} alElegir={subir}>
            {robot.foto_url ? 'Cambiar foto' : 'Poner foto'}
          </ElegirFoto>
          {fotoFallida && !ocupado && (
            <button
              type="button"
              className="boton"
              onClick={() => {
                subir(fotoFallida)
              }}
            >
              Reintentar
            </button>
          )}
        </div>
      </div>
      {mensajes}
      <form onSubmit={renombrar}>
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
          <button type="submit" className="boton" disabled={ocupado || nombre === robot.nombre}>
            {haciendo === 'nombre' ? 'Guardando…' : 'Guardar nombre'}
          </button>
          <button
            type="button"
            className="boton boton-suave"
            disabled={ocupado}
            onClick={() => {
              setError(undefined)
              setHecho(undefined)
              setConfirmando(true)
            }}
          >
            Borrar robot
          </button>
        </div>
      </form>
    </Dialogo>
  )
}
