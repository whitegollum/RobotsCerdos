import { Component, createRef } from 'react'
import type { ReactNode } from 'react'

interface Leyendo {
  fila: Element
  arriba: number
}

/**
 * Una lista a la que se le añaden filas por arriba sin que se mueva la que se está leyendo (RF-403).
 * Hay navegadores que ya lo hacen, pero no todos. Es una clase porque solo así se puede medir justo
 * antes de que cambie la página.
 */
export class SinSaltos extends Component<{ className: string; children: ReactNode }> {
  private readonly caja = createRef<HTMLDivElement>()

  override getSnapshotBeforeUpdate(): Leyendo | null {
    const filas = [...(this.caja.current?.querySelectorAll('li') ?? [])]
    // Si se ve el principio, lo que se está leyendo queda por encima y no se mueve
    if ((filas[0]?.getBoundingClientRect().top ?? 0) >= 0) return null
    const fila = filas.find((f) => f.getBoundingClientRect().bottom > 0)
    return fila ? { fila, arriba: fila.getBoundingClientRect().top } : null
  }

  override componentDidUpdate(_: unknown, __: unknown, leyendo: Leyendo | null) {
    if (!leyendo?.fila.isConnected) return
    const salto = leyendo.fila.getBoundingClientRect().top - leyendo.arriba
    if (salto !== 0) window.scrollBy({ top: salto, behavior: 'instant' })
  }

  override render() {
    return (
      <div ref={this.caja} className={this.props.className}>
        {this.props.children}
      </div>
    )
  }
}
