import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useMatch } from 'react-router'
import { ApiError } from '../lib/api'
import { rolEnClub } from '../lib/permisos'
import { idDeClub, rutaInterna, rutaParaEntrar } from '../lib/rutas'
import { useSesion } from '../lib/sesion'

/** «Entrar», o el nombre de quien ha entrado con su menú. */
export function Persona() {
  const { usuario, recurso, piarappUrl, salir } = useSesion()
  const { pathname, search } = useLocation()
  const clubId = idDeClub(useMatch('/clubes/:clubId/*')?.params.clubId)
  const menu = useRef<HTMLDetailsElement>(null)
  const [saliendo, setSaliendo] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    const cerrar = (e: Event) => {
      const detalles = menu.current
      if (!detalles?.open) return
      if (e instanceof KeyboardEvent) {
        if (e.key !== 'Escape') return
        detalles.querySelector('summary')?.focus()
      } else if (detalles.contains(e.target as Node)) return
      detalles.open = false
    }
    document.addEventListener('click', cerrar)
    document.addEventListener('keydown', cerrar)
    return () => {
      document.removeEventListener('click', cerrar)
      document.removeEventListener('keydown', cerrar)
    }
  }, [])

  // Mientras no se sabe, no se ofrece entrar a quien quizá ya ha entrado
  if (recurso.datos === undefined && !recurso.error) return null
  if (!usuario) {
    if (pathname === '/entrar') return null
    // Desde la portada se va a elegir club; desde cualquier otra pantalla se vuelve a ella
    const volver = pathname === '/' ? '/gestion' : rutaInterna(pathname + search)
    return (
      <a className="boton" href={rutaParaEntrar(volver)}>
        Entrar
      </a>
    )
  }

  const pulsarSalir = async () => {
    setSaliendo(true)
    setError(undefined)
    try {
      await salir()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se ha podido salir.')
    } finally {
      setSaliendo(false)
    }
  }

  return (
    <details className="persona" ref={menu}>
      <summary>
        <span>{usuario.nombre}</span>
        <ChevronDown aria-hidden="true" />
      </summary>
      <div className="menu">
        <a href={`${piarappUrl}/perfil`}>Mi cuenta en PiarApp</a>
        {clubId !== null && rolEnClub(usuario, clubId) === 'administrador' && (
          <a href={`${piarappUrl}/clubes/${clubId}/miembros`}>Gestionar administradores</a>
        )}
        <button type="button" disabled={saliendo} onClick={() => void pulsarSalir()}>
          {saliendo ? 'Saliendo…' : 'Salir'}
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
    </details>
  )
}
