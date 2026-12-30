import { useState } from 'react'
import type { SyntheticEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Confirmar } from '../components/Confirmar'
import { FotoRobot } from '../components/FotoRobot'
import { Titulo } from '../components/Titulo'
import { Carga, Fallo } from '../components/ui'
import { api, ApiError, mensajeDe } from '../lib/api'
import { useAvisar } from '../lib/avisos'
import { useClub } from '../lib/club'
import { campeonDe, quedan, type Torneo } from '../lib/cuadro'
import { enOrden, type Robot } from '../lib/robots'
import { contar, contiene, lineas, textoDeCuenta } from '../lib/seleccion'
import { useApi } from '../lib/useApi'

export default function NuevoTorneo() {
  const club = useClub()
  const avisar = useAvisar()
  const navegar = useNavigate()
  const torneos = `/clubes/${club.id}/torneos`
  const robots = useApi<Robot[]>(`/clubes/${club.id}/robots`)
  const enDirecto = useApi<Torneo | null>(`${torneos}/en-directo`)
  const propuesto = useApi<{ nombre: string }>(`${torneos}/nombre-libre`)

  const [escrito, setEscrito] = useState<string>()
  const [marcados, setMarcados] = useState<ReadonlySet<number>>(new Set())
  const [texto, setTexto] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [creando, setCreando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [error, setError] = useState<string>()

  const nombre = escrito ?? propuesto.datos?.nombre ?? ''
  const nuevos = lineas(texto)
  const lista = robots.datos ?? []
  const cuenta = contar(lista, marcados, nuevos)
  const actual = enDirecto.datos ?? undefined

  const crear = async (finalizar_id?: number) => {
    setCreando(true)
    setError(undefined)
    try {
      const torneo = await api.post<Torneo>(torneos, {
        nombre,
        robot_ids: lista.filter((r) => marcados.has(r.id)).map((r) => r.id),
        nuevos,
        finalizar_id,
      })
      avisar(`Torneo creado: ${torneo.nombre}`)
      await navegar(`/clubes/${club.id}/gestion/torneo`)
    } catch (fallo) {
      setConfirmando(false)
      setCreando(false)
      setError(mensajeDe(fallo))
      // Otra persona ha podido crear un torneo o borrar un robot, o este se creó y no llegó la respuesta
      enDirecto.recargar()
      robots.recargar()
      if (fallo instanceof ApiError && fallo.estado === 409) await proponer(mensajeDe(fallo))
    }
  }

  const proponer = async (motivo: string) => {
    try {
      const pedido = encodeURIComponent(nombre)
      const libre = await api.get<{ nombre: string }>(`${torneos}/nombre-libre?nombre=${pedido}`)
      if (!nombre.trim() || libre.nombre === nombre.trim()) return
      setEscrito(libre.nombre)
      setError(`${motivo.replace(/\.$/, '')}. Te proponemos «${libre.nombre}», y puedes cambiarlo.`)
    } catch {
      // Ya se ha explicado por qué no se creó: el nombre se puede cambiar a mano
    }
  }

  const enviar = (e: SyntheticEvent) => {
    e.preventDefault()
    if (actual) setConfirmando(true)
    else void crear()
  }

  const alternar = (id: number) => {
    const otros = new Set(marcados)
    if (!otros.delete(id)) otros.add(id)
    setMarcados(otros)
  }

  return (
    <form className="apartado" onSubmit={enviar}>
      <Titulo texto="Nuevo torneo" />
      {enDirecto.error && (
        <Fallo mensaje={enDirecto.error.message} reintentar={enDirecto.recargar} />
      )}
      {actual && (
        <p className="tenue">
          «{actual.nombre}» está en directo y se finalizará al crear otro.{' '}
          <Link to={`/clubes/${club.id}/gestion/torneo`}>Ver su cuadro</Link>
        </p>
      )}
      <label className="campo">
        Nombre del torneo
        <input
          type="text"
          value={nombre}
          autoComplete="off"
          onChange={(e) => {
            setEscrito(e.target.value)
          }}
        />
      </label>
      <fieldset>
        <legend>Robots del club</legend>
        <Carga recurso={robots} vacio="Aún no hay robots. Escríbelos debajo.">
          {(todos) => {
            const visibles = enOrden(todos).filter((r) => contiene(r.nombre, busqueda))
            return (
              <>
                {todos.length > 8 && (
                  <label className="campo">
                    Buscar
                    <input
                      type="search"
                      value={busqueda}
                      onChange={(e) => {
                        setBusqueda(e.target.value)
                      }}
                      onKeyDown={(e) => {
                        // Buscar no es crear el torneo
                        if (e.key === 'Enter') e.preventDefault()
                      }}
                    />
                  </label>
                )}
                {visibles.length === 0 && <p className="tenue">Ningún robot se llama así.</p>}
                <ul className="elegibles">
                  {visibles.map((robot) => (
                    <li key={robot.id}>
                      <label className="fila">
                        <input
                          type="checkbox"
                          checked={marcados.has(robot.id)}
                          onChange={() => {
                            alternar(robot.id)
                          }}
                        />
                        <FotoRobot url={robot.foto_mini_url} dibujo={robot.id} />
                        <span className="nombre">{robot.nombre}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )
          }}
        </Carga>
      </fieldset>
      <label className="campo">
        Robots nuevos, uno por línea
        <textarea
          rows={4}
          value={texto}
          autoComplete="off"
          onChange={(e) => {
            setTexto(e.target.value)
          }}
        />
      </label>
      <div className="barra-pie">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <p role="status">{textoDeCuenta(cuenta)}</p>
        <button type="submit" className="boton" disabled={creando || enDirecto.datos === undefined}>
          {creando ? 'Creando…' : 'Crear torneo y sortear'}
        </button>
      </div>
      {confirmando && actual && (
        <Confirmar
          titulo={`¿Finalizar ${actual.nombre}?`}
          accion="Finalizar y crear"
          haciendo="Creando…"
          alConfirmar={() => crear(actual.id)}
          alCerrar={() => {
            setConfirmando(false)
          }}
        >
          <p>
            {campeonDe(actual)
              ? 'Pasará a los finalizados y ya no se podrá cambiar.'
              : `${quedan(actual.total - actual.disputados)}. Se quedará sin campeón y ya no se podrá cambiar.`}
          </p>
        </Confirmar>
      )}
    </form>
  )
}
