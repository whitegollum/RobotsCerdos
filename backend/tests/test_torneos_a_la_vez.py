"""Con conexiones reales: lo que ocurre a la vez y lo que falla a mitad (CE-305)."""

from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier, Thread
from types import ModuleType

import pytest
from sqlalchemy import func, select

from app.database.sesion import SessionLocal
from app.errores import Conflicto, ErrorDeDominio, NoEncontrado, ReglaIncumplida
from app.models import Participante, Robot, Torneo
from app.schemas.torneo import TorneoCreate, TorneoMarcar, TorneoResponse
from app.services import cuadro, robot_service, torneo_service
from tests.imagenes import bytes_de, cuadrantes

QUIEN = 12
NOMBRES = ["Uno", "Dos", "Tres", "Cuatro"]


def crear(club_id: int, finalizar_id: int | None = None) -> TorneoResponse:
    with SessionLocal() as db:
        return torneo_service.crear(
            db, club_id, TorneoCreate(nuevos=NOMBRES, finalizar_id=finalizar_id), QUIEN
        )


def orden(torneo: TorneoResponse, posicion: int, rival: int = 1) -> TorneoMarcar:
    (combate,) = [c for c in torneo.combates if (c.ronda, c.posicion) == (1, posicion)]
    ganador = combate.rival_1_id if rival == 1 else combate.rival_2_id
    assert ganador
    return TorneoMarcar(ronda=1, posicion=posicion, ganador_id=ganador, version=torneo.version)


def marcar(club_id: int, torneo: TorneoResponse, datos: TorneoMarcar) -> TorneoResponse:
    with SessionLocal() as db:
        return torneo_service.marcar(db, club_id, torneo.id, datos, QUIEN)


def finalizar(club_id: int, torneo: TorneoResponse) -> TorneoResponse:
    with SessionLocal() as db:
        return torneo_service.finalizar(db, club_id, torneo.id, torneo.version, QUIEN)


def leer(club_id: int, torneo_id: int) -> TorneoResponse:
    with SessionLocal() as db:
        return torneo_service.detalle(db, club_id, torneo_id)


def estado(club_id: int) -> tuple[object, ...]:
    with SessionLocal() as db:
        torneos = db.scalars(select(Torneo.id).where(Torneo.club_id == club_id).order_by(Torneo.id)).all()
        fichas = db.scalars(select(Robot.nombre).where(Robot.club_id == club_id).order_by(Robot.id)).all()
        return [torneo_service.detalle(db, club_id, t) for t in torneos], fichas


def a_la_vez(*tareas: Callable[[], object]) -> list[str]:
    """Lo que le pasa a cada una: «bien» o el nombre de su error de dominio."""
    salida = Barrier(len(tareas))

    def hacer(tarea: Callable[[], object]) -> str:
        salida.wait(5)
        try:
            tarea()
        except ErrorDeDominio as error:
            return type(error).__name__
        return "bien"

    with ThreadPoolExecutor(len(tareas)) as hilos:
        return list(hilos.map(hacer, tareas))


def test_dos_altas_crean_un_solo_torneo(club_real: int) -> None:
    anterior: int | None = None
    for n in range(1, 9):
        resultado = a_la_vez(*[lambda: crear(club_real, anterior)] * 3)  # noqa: B023
        assert sorted(resultado) == ["Conflicto", "Conflicto", "bien"]
        with SessionLocal() as db:
            assert db.scalar(select(func.count()).where(Torneo.club_id == club_real)) == n
            actual = torneo_service._en_directo(db, club_real)
            assert actual
            anterior = actual.id


def test_dos_marcas_a_la_vez_solo_una_vale(club_real: int) -> None:
    torneo = crear(club_real)
    for _ in range(8):
        # En combates distintos: la segunda tampoco ha visto la primera
        resultado = a_la_vez(
            lambda: marcar(club_real, torneo, orden(torneo, 0)),  # noqa: B023
            lambda: marcar(club_real, torneo, orden(torneo, 1)),  # noqa: B023
        )
        assert sorted(resultado) == ["Conflicto", "bien"]
        despues = leer(club_real, torneo.id)
        assert (despues.version, despues.disputados) == (torneo.version + 1, 1)
        torneo = crear(club_real, torneo.id)


def test_la_misma_marca_a_la_vez(club_real: int) -> None:
    torneo = crear(club_real)
    datos = orden(torneo, 0)
    assert a_la_vez(*[lambda: marcar(club_real, torneo, datos)] * 3) == ["bien"] * 3
    assert leer(club_real, torneo.id).version == torneo.version + 1


def test_finalizar_mientras_otro_marca(club_real: int) -> None:
    torneo = crear(club_real)
    for _ in range(8):
        resultado = a_la_vez(
            lambda: marcar(club_real, torneo, orden(torneo, 0)),  # noqa: B023
            lambda: finalizar(club_real, torneo),  # noqa: B023
        )
        assert sorted(resultado) == ["Conflicto", "bien"]
        despues = leer(club_real, torneo.id)
        assert despues.disputados == (1 if resultado[0] == "bien" else 0)
        torneo = crear(club_real, torneo.id)


def test_borrar_un_robot_mientras_se_sortea(club_real: int) -> None:
    """O no entra en el torneo, o no se borra."""
    for _ in range(8):
        torneo = crear(club_real)
        finalizar(club_real, torneo)
        with SessionLocal() as db:
            ids = list(db.scalars(select(Robot.id).where(Robot.club_id == club_real)))

        def sortear(ids: list[int] = ids) -> None:
            with SessionLocal() as db:
                torneo_service.crear(db, club_real, TorneoCreate(robot_ids=ids), QUIEN)

        def borrar(robot_id: int = ids[0]) -> None:
            with SessionLocal() as db:
                robot_service.borrar(db, club_real, robot_id, QUIEN)

        resultado = a_la_vez(sortear, borrar)
        assert resultado in (["bien", ReglaIncumplida.__name__], [NoEncontrado.__name__, "bien"])
        with SessionLocal() as db:
            actual = torneo_service.en_directo(db, club_real)
            if actual:
                finalizar(club_real, actual)


def test_cambiar_una_ficha_mientras_se_finaliza(club_real: int) -> None:
    for n in range(8):
        torneo = crear(club_real)
        with SessionLocal() as db:
            robot_id = db.scalar(select(Participante.robot_id).where(Participante.torneo_id == torneo.id))
        assert robot_id

        def renombrar(nombre: str = f"Nuevo {n}", robot_id: int = robot_id) -> None:
            with SessionLocal() as db:
                robot = robot_service.obtener(db, club_real, robot_id, bloquear=True)
                robot.nombre = nombre
                robot.nombre_clave = nombre.casefold()
                db.commit()

        assert a_la_vez(lambda: finalizar(club_real, torneo), renombrar) == ["bien", "bien"]  # noqa: B023
        # Sea cual sea el que quedó, ya no cambia
        guardado = leer(club_real, torneo.id)
        renombrar(f"Después {n}")
        assert leer(club_real, torneo.id) == guardado


# ---------- Fallos a mitad ----------


class Corte(Exception):
    pass


@pytest.mark.parametrize("donde", ["reunir", "_cerrar", "sortear", "_detalle"])
def test_si_crear_falla_no_cambia_nada(club_real: int, monkeypatch: pytest.MonkeyPatch, donde: str) -> None:
    """RF-305: ni fichas sueltas ni el torneo anterior finalizado."""
    anterior = crear(club_real)
    antes = estado(club_real)
    modulo = {"reunir": robot_service, "sortear": cuadro}.get(donde, torneo_service)
    original = getattr(modulo, donde)
    veces = 0

    def cortar(*args: object, **kwargs: object) -> None:
        nonlocal veces
        veces += 1
        original(*args, **kwargs)
        raise Corte

    with monkeypatch.context() as m:
        m.setattr(modulo, donde, cortar)
        datos = TorneoCreate(nuevos=[*NOMBRES, "Otro más"], finalizar_id=anterior.id)
        with pytest.raises(Corte), SessionLocal() as db:
            torneo_service.crear(db, club_real, datos, QUIEN)
    assert veces == 1
    assert estado(club_real) == antes


def test_si_marcar_o_finalizar_falla_no_cambia_nada(club_real: int, monkeypatch: pytest.MonkeyPatch) -> None:
    torneo = crear(club_real)
    antes = estado(club_real)

    def cortar(*_: object) -> None:
        raise Corte

    with monkeypatch.context() as m:
        m.setattr(torneo_service, "_detalle", cortar)
        with pytest.raises(Corte):
            marcar(club_real, torneo, orden(torneo, 0))
        with pytest.raises(Corte):
            finalizar(club_real, torneo)
    assert estado(club_real) == antes
    with pytest.raises(Conflicto):
        crear(club_real)


# ---------- Entre dos pasos ----------


def _colar_tras(
    m: pytest.MonkeyPatch, modulo: ModuleType, paso: str, intrusa: Callable[[], object]
) -> list[Thread]:
    """Lanza otra operación justo después de un paso, y le da tiempo a terminar si nada la frena."""
    original = getattr(modulo, paso)

    def con_intrusa(*args: object, **kwargs: object) -> object:
        resultado = original(*args, **kwargs)
        hilo = Thread(target=intrusa, daemon=True)
        hilo.start()
        hilo.join(0.5)
        assert hilo.is_alive(), "la otra operación no ha esperado"
        hilos.append(hilo)
        return resultado

    hilos: list[Thread] = []
    m.setattr(modulo, paso, con_intrusa)
    return hilos


def _esperar(hilos: list[Thread]) -> None:
    (hilo,) = hilos
    hilo.join(5)
    assert not hilo.is_alive()


def test_la_foto_no_se_elimina_mientras_se_copia_al_historico(
    club_real: int, fotos: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    torneo = crear(club_real)
    with SessionLocal() as db:
        robot_id = db.scalar(select(Robot.id).where(Robot.club_id == club_real, Robot.nombre == "Uno"))
    assert robot_id

    def poner_foto() -> None:
        with SessionLocal() as db:
            robot_service.cambiar_foto(db, club_real, robot_id, bytes_de(cuadrantes()))

    poner_foto()
    with monkeypatch.context() as m:
        hilos = _colar_tras(m, torneo_service, "_cerrar", poner_foto)
        finalizar(club_real, torneo)
        _esperar(hilos)
    (guardada,) = [p.foto_url for p in leer(club_real, torneo.id).participantes if p.nombre == "Uno"]
    assert guardada
    # La del histórico y la nueva de la ficha
    assert guardada.rpartition("/")[2] in {f.name for f in fotos.iterdir()}
    assert len(list(fotos.iterdir())) == 2


def test_un_robot_elegido_no_se_borra_antes_de_entrar(
    club_real: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    finalizar(club_real, crear(club_real))
    with SessionLocal() as db:
        ids = list(db.scalars(select(Robot.id).where(Robot.club_id == club_real)))
    rechazos: list[str] = []

    def borrar() -> None:
        with SessionLocal() as db:
            try:
                robot_service.borrar(db, club_real, ids[0], QUIEN)
            except ReglaIncumplida as error:
                rechazos.append(error.mensaje)

    with monkeypatch.context() as m:
        hilos = _colar_tras(m, robot_service, "reunir", borrar)
        torneo = crear(club_real)
        _esperar(hilos)
    assert len(torneo.participantes) == 4
    assert len(rechazos) == 1
