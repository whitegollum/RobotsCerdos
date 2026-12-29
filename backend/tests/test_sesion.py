"""Duración de la sesión y cambios de rol, con el reloj controlado."""

from collections.abc import Awaitable, Callable
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest
from fastapi import Response
from httpx import AsyncClient
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.database.sesion import SessionLocal
from app.models import Rol, Sesion
from app.schemas.piarapp import Identidad
from app.services import piarapp as cliente_piarapp
from app.services import sesion_service
from tests.conftest import EntrarComo, Reloj
from tests.piarapp_simulado import PiarAppSimulado, ejemplo

ANA = "GET /api/sso/usuarios/12"


type Consulta = Callable[[], Awaitable[dict[int, str] | None]]


def _caido() -> Response:
    return Response(status_code=503)


@pytest.fixture
def usuario(cliente: AsyncClient, entrar_como: EntrarComo, hora: Reloj) -> Consulta:
    """Ana ha entrado. Devuelve cómo la ve la web en cada momento."""
    entrar_como(12)

    async def consultar() -> dict[int, str] | None:
        u = (await cliente.get("/api/auth/sesion")).json()["usuario"]
        return {c["club_id"]: c["rol"] for c in u["clubes"]} if u else None

    return consultar


INICIAL = {1: "administrador", 4: "socio"}


async def test_cambio_de_rol_en_15_minutos(usuario: Consulta, piarapp: PiarAppSimulado, hora: Reloj) -> None:
    piarapp.personas[12] |= {"clubes": [{"club_id": 1, "rol": "socio"}], "nombre": "Ana G."}
    hora.avanzar(minutes=14)
    assert await usuario() == INICIAL
    assert piarapp.llamadas.count(ANA) == 0
    hora.avanzar(minutes=2)
    assert await usuario() == {1: "socio"}
    await usuario()
    assert piarapp.llamadas.count(ANA) == 1


async def test_baja_en_piarapp_cierra_la_sesion(
    usuario: Consulta,
    piarapp: PiarAppSimulado,
    hora: Reloj,
    db: Session,
) -> None:
    piarapp.personas[12] = {"usuario_id": 12, "activo": False}
    hora.avanzar(minutes=16)
    assert await usuario() is None
    assert db.scalar(select(func.count()).select_from(Sesion)) == 0


async def test_margen_de_4_horas_sin_piarapp(
    usuario: Consulta,
    piarapp: PiarAppSimulado,
    hora: Reloj,
) -> None:
    assert await usuario() == INICIAL
    piarapp.fallo = _caido
    hora.avanzar(hours=3, minutes=59)
    for _ in range(5):
        assert await usuario() == INICIAL
    # Tras un fallo no se insiste hasta pasado un minuto
    assert piarapp.llamadas.count(ANA) == 1
    hora.avanzar(minutes=2)
    assert await usuario() is None
    # Se ha cerrado: que PiarApp vuelva no la recupera
    piarapp.fallo = None
    assert await usuario() is None


async def test_si_piarapp_vuelve_se_aplica_lo_nuevo_y_el_margen_empieza_de_cero(
    usuario: Consulta,
    piarapp: PiarAppSimulado,
    hora: Reloj,
) -> None:
    assert await usuario() == INICIAL
    piarapp.fallo = _caido
    hora.avanzar(hours=3)
    assert await usuario() == INICIAL
    piarapp.fallo = None
    piarapp.personas[12]["clubes"] = [{"club_id": 4, "rol": "administrador"}]
    hora.avanzar(minutes=2)
    assert await usuario() == {4: "administrador"}
    piarapp.fallo = _caido
    hora.avanzar(hours=3)
    assert await usuario() == {4: "administrador"}


async def test_dura_7_dias_aunque_se_use(usuario: Consulta, hora: Reloj) -> None:
    for _ in range(6):
        hora.avanzar(days=1)
        assert await usuario() == INICIAL
    hora.avanzar(hours=23)
    assert await usuario() == INICIAL
    hora.avanzar(hours=1)
    assert await usuario() is None


async def test_las_caducadas_se_borran_al_entrar(
    usuario: Consulta,
    entrar_como: EntrarComo,
    hora: Reloj,
    db: Session,
) -> None:
    hora.avanzar(days=8)
    entrar_como(13)
    assert db.scalars(select(Sesion.usuario_id)).all() == [13]


def test_dos_peticiones_simultaneas_no_usan_el_rol_antiguo(
    base_migrada: None, hora: Reloj, monkeypatch: pytest.MonkeyPatch
) -> None:
    """La segunda espera a la primera y ve el rol nuevo, sin volver a preguntar."""
    consultas = 0
    nueva = Identidad.model_validate(ejemplo("identidad-administrador") | {"clubes": []})

    def identidad(_: int) -> Identidad:
        nonlocal consultas
        consultas += 1
        # Tiempo de sobra para que la otra llegue al bloqueo
        with SessionLocal() as db:
            db.execute(select(func.pg_sleep(0.4)))
        return nueva

    monkeypatch.setattr(cliente_piarapp, "identidad", identidad)
    with SessionLocal() as db:
        token = sesion_service.crear(db, Identidad.model_validate(ejemplo("identidad-administrador")))
    hora.avanzar(minutes=16)
    salida = Barrier(2)

    def pedir(_: int) -> Rol | None:
        with SessionLocal() as db:
            salida.wait()
            sesion = sesion_service.obtener(db, token)
            assert sesion is not None
            return sesion.rol_en(1)

    try:
        with ThreadPoolExecutor(2) as hilos:
            assert list(hilos.map(pedir, range(2))) == [None, None]
        assert consultas == 1
    finally:
        with SessionLocal() as db:
            db.execute(delete(Sesion))
            db.commit()


async def test_un_club_recien_creado_se_ve_al_entrar(
    usuario: Consulta, cliente: AsyncClient, entrar_como: EntrarComo, piarapp: PiarAppSimulado, hora: Reloj
) -> None:
    assert await usuario() == INICIAL
    hora.avanzar(minutes=2)
    piarapp.clubes.append({"club_id": 9, "nombre": "Nuevo", "logo_url": None})
    piarapp.personas[12]["clubes"].append({"club_id": 9, "rol": "administrador"})
    # La copia de los clubes aún es reciente, pero no lo tiene
    entrar_como(12)
    assert await usuario() == INICIAL | {9: "administrador"}
