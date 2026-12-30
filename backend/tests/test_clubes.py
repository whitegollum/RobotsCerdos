import logging
from threading import Event
from typing import Any

import pytest
from fastapi import Response
from httpx import AsyncClient
from sqlalchemy.orm import Session

from app.database.sesion import SessionLocal
from app.models import Club, EstadoTorneo, Robot, Torneo
from app.schemas.piarapp import ClubDePiarApp
from app.services import club_service
from app.services import piarapp as cliente_piarapp
from app.utils import reloj
from tests.conftest import Reloj
from tests.piarapp_simulado import PiarAppSimulado

CLUBES = "GET /api/sso/clubes"


async def nombre(cliente: AsyncClient, club_id: int = 1) -> tuple[int, str]:
    r = await cliente.get(f"/api/clubes/{club_id}")
    return r.status_code, r.json().get("nombre") or r.json()["detail"]


async def test_aparece_sin_darlo_de_alta(cliente: AsyncClient, piarapp: PiarAppSimulado) -> None:
    r = await cliente.get("/api/clubes/1")
    assert r.status_code == 200
    assert r.json() == {
        "id": 1,
        "nombre": "Cerdos Voladores",
        "logo_url": piarapp.clubes[0]["logo_url"],
    }


async def test_un_logo_de_otro_sitio_no_se_usa(cliente: AsyncClient, piarapp: PiarAppSimulado) -> None:
    piarapp.clubes[0]["logo_url"] = "https://app2.cerdosvoladores.org.otra.com/x.png"
    assert (await cliente.get("/api/clubes/1")).json()["logo_url"] is None


async def test_se_renueva_cada_15_minutos(
    cliente: AsyncClient, piarapp: PiarAppSimulado, hora: Reloj
) -> None:
    assert await nombre(cliente) == (200, "Cerdos Voladores")
    piarapp.clubes[0]["nombre"] = "Cerdos Muy Voladores"
    hora.avanzar(minutes=14)
    assert await nombre(cliente) == (200, "Cerdos Voladores")
    assert piarapp.llamadas.count(CLUBES) == 1
    hora.avanzar(minutes=2)
    # Nadie espera a PiarApp: quien llega primero aún ve la copia
    await nombre(cliente)
    assert await nombre(cliente) == (200, "Cerdos Muy Voladores")


async def test_club_nuevo_sin_esperar_15_minutos(
    cliente: AsyncClient, piarapp: PiarAppSimulado, hora: Reloj
) -> None:
    await nombre(cliente)
    piarapp.clubes.append({"club_id": 9, "nombre": "Nuevo", "logo_url": None})
    hora.avanzar(minutes=2)
    assert await nombre(cliente, 9) == (200, "Nuevo")


async def test_club_inexistente_no_satura_piarapp(
    cliente: AsyncClient, piarapp: PiarAppSimulado, hora: Reloj
) -> None:
    for club_id in range(50, 60):
        assert await nombre(cliente, club_id) == (404, "No encontramos este club")
    assert piarapp.llamadas.count(CLUBES) == 1


@pytest.mark.parametrize("club_id", ["0", "-1", "2147483648", "x"])
async def test_identificador_no_valido(cliente: AsyncClient, club_id: str) -> None:
    assert (await cliente.get(f"/api/clubes/{club_id}")).status_code == 422


async def test_ausente_se_oculta_y_si_vuelve_reaparece(
    cliente: AsyncClient, db: Session, piarapp: PiarAppSimulado, hora: Reloj
) -> None:
    await nombre(cliente)
    quitado = piarapp.clubes.pop(1)
    hora.avanzar(minutes=16)
    await nombre(cliente)
    assert await nombre(cliente, 4) == (404, "No encontramos este club")
    assert db.get(Club, 4) is not None
    piarapp.clubes.append(quitado)
    hora.avanzar(minutes=16)
    await nombre(cliente)
    assert await nombre(cliente, 4) == (200, "Club de ejemplo")


@pytest.mark.parametrize("caso", ["caído", "lista vacía"])
async def test_si_piarapp_falla_se_conserva_la_copia(
    cliente: AsyncClient, piarapp: PiarAppSimulado, hora: Reloj, caso: str
) -> None:
    await nombre(cliente)
    if caso == "caído":
        piarapp.fallo = lambda: Response(status_code=503)
    piarapp.clubes = []
    hora.avanzar(days=3)
    for _ in range(5):
        assert await nombre(cliente) == (200, "Cerdos Voladores")
    # Un intento por minuto como mucho
    assert piarapp.llamadas.count(CLUBES) == 2


async def test_sin_copia_y_sin_piarapp_no_se_dice_que_no_existe(
    cliente: AsyncClient, piarapp: PiarAppSimulado
) -> None:
    piarapp.fallo = lambda: Response(status_code=503)
    assert await nombre(cliente) == (503, "PiarApp no está disponible ahora mismo")


# ---------- Sin esperar a PiarApp ----------


def test_con_piarapp_lento_se_sirve_la_copia(club_real: int, monkeypatch: pytest.MonkeyPatch) -> None:
    llamado, contesta, llamadas = Event(), Event(), []

    def lento() -> list[ClubDePiarApp]:
        llamadas.append(1)
        llamado.set()
        assert contesta.wait(10)
        return [ClubDePiarApp(club_id=club_real, nombre="Renovado", logo_url=None)]

    monkeypatch.setattr(cliente_piarapp, "clubes", lento)
    monkeypatch.setattr(club_service, "_es_reciente", lambda _: False)
    with SessionLocal() as db:
        for _ in range(3):
            assert club_service.obtener(db, club_real).nombre == "De paso"
        assert llamado.wait(10)
        contesta.set()
        # El hilo suelta el turno al terminar
        with club_service._renovando:
            pass
        assert club_service.obtener(db, club_real).nombre == "Renovado"
    assert len(llamadas) == 1


def test_un_fallo_inesperado_al_renovar_se_anota_y_no_bloquea(
    club_real: int, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    def roto() -> list[ClubDePiarApp]:
        raise RuntimeError("inesperado")

    monkeypatch.setattr(cliente_piarapp, "clubes", roto)
    with caplog.at_level(logging.ERROR):
        club_service._renovar_aparte()
    assert "No se ha podido renovar" in caplog.text
    assert not club_service._renovando.locked()


# ---------- Portada (RF-413) ----------


async def portada(cliente: AsyncClient, **parametros: int) -> list[dict[str, Any]]:
    r = await cliente.get("/api/clubes", params=parametros)
    assert r.status_code == 200, r.text
    recibida = r.json()
    assert isinstance(recibida, list)
    return recibida


def con_robot(db: Session, club_id: int) -> None:
    ahora = reloj.ahora()
    db.add(
        Robot(club_id=club_id, nombre="R", nombre_clave="r", fecha_creacion=ahora, fecha_actualizacion=ahora)
    )
    db.commit()


def con_torneo(db: Session, club_id: int, estado: EstadoTorneo) -> None:
    ahora = reloj.ahora()
    db.add(
        Torneo(
            club_id=club_id,
            nombre=estado,
            nombre_clave=estado,
            estado=estado,
            version=1,
            fecha_creacion=ahora,
            fecha_actualizacion=ahora,
            fecha_finalizacion=ahora if estado == EstadoTorneo.FINALIZADO else None,
        )
    )
    db.commit()


async def test_la_portada_solo_ensena_clubes_con_actividad(
    cliente: AsyncClient, db: Session, piarapp: PiarAppSimulado, hora: Reloj
) -> None:
    piarapp.clubes = [
        {"club_id": n, "nombre": nombre, "logo_url": None}
        for n, nombre in ((1, "Zorros"), (2, "Bielas"), (3, "Sin nada"), (4, "Arañas"), (5, "Oculto"))
    ]
    assert await nombre(cliente) == (200, "Zorros")
    assert await portada(cliente) == []
    con_torneo(db, 1, EstadoTorneo.EN_DIRECTO)
    con_robot(db, 1)
    con_robot(db, 2)
    con_torneo(db, 4, EstadoTorneo.FINALIZADO)
    con_robot(db, 5)
    piarapp.clubes.pop()
    hora.avanzar(minutes=16)
    await portada(cliente)
    recibida = await portada(cliente)
    # El que está en directo, primero; los demás, por nombre
    assert [(c["id"], c["en_directo"]) for c in recibida] == [(1, True), (4, False), (2, False)]
    assert recibida[0] == {"id": 1, "nombre": "Zorros", "logo_url": None, "en_directo": True}
    assert [c["id"] for c in await portada(cliente, limite=1)] == [1]
    for limite in (0, 101):
        assert (await cliente.get("/api/clubes", params={"limite": limite})).status_code == 422
