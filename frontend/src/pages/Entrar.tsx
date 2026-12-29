import { Link, Navigate, useSearchParams } from 'react-router'
import { Titulo } from '../components/Titulo'
import { rutaInterna, rutaParaEntrar } from '../lib/rutas'
import { useSesion } from '../lib/sesion'

const ERRORES = {
  cancelado: { titulo: 'No has entrado', texto: 'Has cancelado la entrada en PiarApp.' },
  caducado: {
    titulo: 'No se ha podido entrar',
    texto: 'El permiso de PiarApp ha caducado o ya se había usado. Empieza de nuevo.',
  },
  'no-disponible': {
    titulo: 'PiarApp no está disponible ahora mismo',
    texto: 'Inténtalo dentro de un momento. Mientras tanto puedes ver los torneos sin entrar.',
  },
  demasiados: {
    titulo: 'Demasiados intentos seguidos',
    texto: 'Espera un minuto y vuelve a intentarlo.',
  },
}

export default function Entrar() {
  const { usuario } = useSesion()
  const [parametros] = useSearchParams()
  const volver = rutaInterna(parametros.get('volver'))
  const codigo = parametros.get('error') ?? ''
  const error = Object.hasOwn(ERRORES, codigo) ? ERRORES[codigo as keyof typeof ERRORES] : undefined

  if (usuario) return <Navigate to={volver.startsWith('/entrar') ? '/' : volver} replace />
  return (
    <section className="tarjeta">
      <Titulo texto={error?.titulo ?? 'Entrar'} />
      <p className="tenue">
        {error?.texto ?? 'Para dirigir los torneos de tu club, usa tu cuenta de PiarApp.'}
      </p>
      <a className="boton" href={rutaParaEntrar(volver)}>
        {codigo === 'no-disponible' ? 'Reintentar' : 'Entrar con PiarApp'}
      </a>
      {/* La gestión devolvería aquí a quien no ha entrado */}
      <Link to={volver.replace(/\/gestion.*$/, '') || '/'}>Seguir sin entrar</Link>
    </section>
  )
}
