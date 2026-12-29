"""El sorteo y el avance, con todos los tamaños admitidos (CAL-9)."""

from collections import Counter
from random import Random

import pytest

from app.errores import ReglaIncumplida
from app.models import Combate
from app.services import cuadro as c
from app.services.cuadro import Cuadro

TAMANOS = range(3, 65)


def foto_fija(cuadro: Cuadro) -> dict[tuple[int, int], tuple[int | None, int | None, int | None]]:
    return {sitio: (x.rival_1_id, x.rival_2_id, x.ganador_id) for sitio, x in cuadro.items()}


def jugar(cuadro: Cuadro, azar: Random, hasta: int | None = None) -> int:
    jugados = 0
    while (hasta is None or jugados < hasta) and (combate := c.siguiente(cuadro)):
        ganador = azar.choice([combate.rival_1_id, combate.rival_2_id])
        assert ganador
        c.marcar(cuadro, combate, ganador)
        jugados += 1
    return jugados


def exigir_coherente(cuadro: Cuadro) -> None:
    """Cada sitio a partir de la segunda ronda lo ocupa justo el ganador del combate anterior."""
    for (ronda, posicion), combate in cuadro.items():
        if ronda > 1:
            assert combate.rival_1_id == cuadro[ronda - 1, posicion * 2].ganador_id
            assert combate.rival_2_id == cuadro[ronda - 1, posicion * 2 + 1].ganador_id
        if combate.ganador_id is not None:
            assert combate.ganador_id in {combate.rival_1_id, combate.rival_2_id}


# ---------- Sorteo ----------


@pytest.mark.parametrize(
    ("robots", "tamano", "pases", "en_primera"), [(3, 4, 1, 1), (8, 8, 0, 4), (9, 16, 7, 1), (64, 64, 0, 32)]
)
def test_los_ejemplos_de_la_especificacion(robots: int, tamano: int, pases: int, en_primera: int) -> None:
    cuadro = c.sortear(range(1, robots + 1), Random(1))
    primera = [x for x in cuadro.values() if x.ronda == 1]
    assert len(primera) * 2 == tamano
    assert sum(c.es_pase(x) for x in primera) == pases
    assert sum(not c.es_pase(x) for x in primera) == en_primera


@pytest.mark.parametrize("robots", TAMANOS)
def test_todos_los_tamanos_acaban_en_un_campeon(robots: int) -> None:
    for semilla in range(20):
        azar = Random(semilla)
        cuadro = c.sortear(range(1, robots + 1), azar)
        colocados = [
            r for x in cuadro.values() if x.ronda == 1 for r in (x.rival_1_id, x.rival_2_id) if r is not None
        ]
        assert sorted(colocados) == list(range(1, robots + 1))
        # Nadie pasa sin combatir fuera de la primera ronda
        assert all(x.ganador_id is None for x in cuadro.values() if x.ronda > 1)
        exigir_coherente(cuadro)
        assert jugar(cuadro, azar) == robots - 1
        exigir_coherente(cuadro)
        assert c.campeon(cuadro) in colocados
        assert all(x.ganador_id is not None for x in cuadro.values())


def test_el_reparto_es_igual_para_todos() -> None:
    """CE-304. Con 9 robots pasan 7: el 77,8 %."""
    azar = Random(2026)
    pasan: Counter[int | None] = Counter()
    sitios: Counter[tuple[int | None, int]] = Counter()
    for _ in range(10_000):
        for (ronda, posicion), combate in c.sortear(range(1, 10), azar).items():
            if ronda == 1:
                sitios[combate.rival_1_id, posicion] += 1
                sitios[combate.rival_2_id, posicion] += 1
                if c.es_pase(combate):
                    pasan[combate.rival_1_id] += 1
    assert len(pasan) == 9
    for veces in pasan.values():
        assert veces == pytest.approx(7777.8, abs=200)
    for robot in range(1, 10):
        for posicion in range(8):
            assert sitios[robot, posicion] == pytest.approx(1250, abs=200)


# ---------- Marcar ----------


def test_el_siguiente_va_por_ronda_y_posicion() -> None:
    cuadro = c.sortear(range(1, 9), Random(1))
    vistos = []
    while combate := c.siguiente(cuadro):
        vistos.append((combate.ronda, combate.posicion))
        c.marcar(cuadro, combate, combate.rival_2_id or 0)
    assert vistos == [(1, 0), (1, 1), (1, 2), (1, 3), (2, 0), (2, 1), (3, 0)]


def test_se_puede_adelantar_un_combate() -> None:
    cuadro = c.sortear(range(1, 9), Random(1))
    ultimo = cuadro[1, 3]
    c.marcar(cuadro, ultimo, ultimo.rival_1_id or 0)
    assert cuadro[2, 1].rival_2_id == ultimo.rival_1_id
    assert c.siguiente(cuadro) is cuadro[1, 0]


def test_lo_que_no_se_puede_marcar() -> None:
    cuadro = c.sortear(range(1, 10), Random(1))
    antes = foto_fija(cuadro)
    pase = next(x for x in cuadro.values() if c.es_pase(x))
    real = next(x for x in cuadro.values() if x.ronda == 1 and not c.es_pase(x))
    for combate, ganador in ((pase, pase.rival_1_id), (cuadro[4, 0], 1), (real, pase.rival_1_id)):
        with pytest.raises(ReglaIncumplida):
            c.marcar(cuadro, combate, ganador or 0)
    assert foto_fija(cuadro) == antes


# ---------- Corregir ----------


def _otro(combate: Combate) -> int:
    otro = combate.rival_2_id if combate.ganador_id == combate.rival_1_id else combate.rival_1_id
    assert otro
    return otro


def test_el_ejemplo_de_d_12() -> None:
    """A gana mal los cuartos; C le gana y se lleva la final. Al corregir, C pierde los dos resultados."""
    cuadro = c.sortear(range(1, 9), Random(1))
    cuartos = cuadro[1, 0]
    a, b = cuartos.rival_1_id, cuartos.rival_2_id
    assert a and b
    c.marcar(cuadro, cuartos, a)
    for posicion in (1, 2, 3):
        c.marcar(cuadro, cuadro[1, posicion], cuadro[1, posicion].rival_1_id or 0)
    contrario = cuadro[2, 0].rival_2_id
    assert contrario
    c.marcar(cuadro, cuadro[2, 0], contrario)
    c.marcar(cuadro, cuadro[2, 1], cuadro[2, 1].rival_1_id or 0)
    c.marcar(cuadro, cuadro[3, 0], contrario)
    assert c.campeon(cuadro) == contrario

    assert c.se_perderian(cuadro, cuartos) == [cuadro[2, 0], cuadro[3, 0]]
    otra_semifinal = foto_fija(cuadro)[2, 1]
    c.marcar(cuadro, cuartos, b)
    fijo = foto_fija(cuadro)
    assert fijo[2, 0] == (b, contrario, None)
    assert fijo[3, 0] == (None, otra_semifinal[2], None)
    assert fijo[2, 1] == otra_semifinal
    assert c.siguiente(cuadro) is cuadro[2, 0]


def test_corregir_en_cualquier_momento_solo_toca_su_camino() -> None:
    con_perdidas = sin_perdidas = 0
    for semilla in range(1500):
        azar = Random(semilla)
        robots = azar.choice(TAMANOS)
        cuadro = c.sortear(range(1, robots + 1), azar)
        jugar(cuadro, azar, hasta=azar.randint(1, robots - 1))
        decidido = azar.choice([x for x in cuadro.values() if x.ganador_id and not c.es_pase(x)])
        perdidos = [(x.ronda, x.posicion) for x in c.se_perderian(cuadro, decidido)]
        antes = foto_fija(cuadro)
        nuevo = _otro(decidido)
        c.marcar(cuadro, decidido, nuevo)
        despues = foto_fija(cuadro)

        exigir_coherente(cuadro)
        assert decidido.ganador_id == nuevo
        # Lo enumerado es justo lo anulado
        assert [s for s in antes if antes[s][2] and not despues[s][2]] == perdidos
        camino = {(r, decidido.posicion >> (r - decidido.ronda)) for r in range(decidido.ronda, 7)}
        assert {s for s in antes if antes[s] != despues[s]} <= camino
        jugar(cuadro, azar)
        assert c.campeon(cuadro)
        con_perdidas += bool(perdidos)
        sin_perdidas += not perdidos
    assert min(con_perdidas, sin_perdidas) > 100
