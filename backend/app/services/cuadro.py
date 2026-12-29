"""El cuadro de un torneo: sorteo y avance, sin base de datos ni HTTP (ARQ-5)."""

from collections.abc import Iterable, Sequence
from random import Random

from app.errores import ReglaIncumplida
from app.models import Combate

type Cuadro = dict[tuple[int, int], Combate]


def sortear(participantes: Sequence[int], azar: Random) -> Cuadro:
    """El cuadro completo, con quienes pasan sin combatir ya en la segunda ronda (RF-303, RF-304)."""
    orden = list(participantes)
    azar.shuffle(orden)
    en_primera = 1
    while en_primera * 2 < len(orden):
        en_primera *= 2
    pases = set(azar.sample(range(en_primera), en_primera * 2 - len(orden)))

    cuadro = montar(
        Combate(ronda=ronda, posicion=posicion)
        for ronda in range(1, en_primera.bit_length() + 1)
        for posicion in range(en_primera >> (ronda - 1))
    )
    por_colocar = iter(orden)
    for posicion in range(en_primera):
        combate = cuadro[1, posicion]
        combate.rival_1_id = next(por_colocar)
        if posicion in pases:
            combate.ganador_id = combate.rival_1_id
            _avanzar(cuadro, combate)
        else:
            combate.rival_2_id = next(por_colocar)
    return cuadro


def montar(combates: Iterable[Combate]) -> Cuadro:
    return {(c.ronda, c.posicion): c for c in combates}


def marcar(cuadro: Cuadro, combate: Combate, ganador_id: int) -> None:
    """Pone o corrige el ganador, lo avanza y anula lo que ya no vale (RF-308, RF-309, RF-311)."""
    if not _esta_completo(combate):
        raise ReglaIncumplida("Este combate aún no tiene a sus dos rivales")
    if ganador_id not in {combate.rival_1_id, combate.rival_2_id}:
        raise ReglaIncumplida("El ganador tiene que ser uno de los dos rivales")
    anulados = se_perderian(cuadro, combate)
    combate.ganador_id = ganador_id
    _avanzar(cuadro, combate)
    for anulado in anulados:
        anulado.ganador_id = None
        _avanzar(cuadro, anulado)


def se_perderian(cuadro: Cuadro, combate: Combate) -> list[Combate]:
    """Los resultados posteriores en el camino a la final, que una corrección anula (D-12)."""
    perdidos: list[Combate] = []
    if es_pase(combate) or combate.ganador_id is None:
        return perdidos
    posterior = _posterior(cuadro, combate)
    while posterior and posterior.ganador_id is not None:
        perdidos.append(posterior)
        posterior = _posterior(cuadro, posterior)
    return perdidos


def siguiente(cuadro: Cuadro) -> Combate | None:
    pendientes = [c for c in cuadro.values() if _esta_completo(c) and c.ganador_id is None]
    return min(pendientes, key=lambda c: (c.ronda, c.posicion), default=None)


def campeon(cuadro: Cuadro) -> int | None:
    return cuadro[max(cuadro)].ganador_id


def es_pase(combate: Combate) -> bool:
    return combate.ronda == 1 and combate.rival_2_id is None


def _esta_completo(combate: Combate) -> bool:
    return combate.rival_1_id is not None and combate.rival_2_id is not None


def _posterior(cuadro: Cuadro, combate: Combate) -> Combate | None:
    return cuadro.get((combate.ronda + 1, combate.posicion // 2))


def _avanzar(cuadro: Cuadro, combate: Combate) -> None:
    """Lleva al combate posterior el ganador de este, o deja su sitio libre si no lo hay."""
    if posterior := _posterior(cuadro, combate):
        if combate.posicion % 2 == 0:
            posterior.rival_1_id = combate.ganador_id
        else:
            posterior.rival_2_id = combate.ganador_id
