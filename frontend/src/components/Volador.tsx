import type { Participante } from '../lib/cuadro'
import { FotoRobot } from './FotoRobot'

/** El ganador con alas. Está escondido hasta que la animación lo mueve. */
export function Volador({ robot }: { robot: Participante | undefined }) {
  if (!robot) return null
  return (
    <div className="volador" aria-hidden="true">
      <Ala lado="izquierda" />
      <Ala lado="derecha" />
      <FotoRobot url={robot.foto_mini_url} dibujo={robot.dibujo} urgente />
    </div>
  )
}

function Ala({ lado }: { lado: 'izquierda' | 'derecha' }) {
  return (
    <span className={`ala ${lado}`}>
      <svg viewBox="0 0 34 30">
        <path
          d="M1 24C3 8 16 1 33 2c-3 4-6 5-9 6 3 0 5 0 7-1-3 6-8 7-11 7 2 1 4 1 6 0-5 9-14 13-25 10z"
          fill="#fff"
        />
        <path d="M3 23c4-9 11-14 21-15" stroke="#ff9cc3" strokeWidth="2" fill="none" />
      </svg>
    </span>
  )
}
