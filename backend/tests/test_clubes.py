import pytest
from fastapi import Response
from httpx import AsyncClient
from sqlalchemy.orm import Session

from app.models import Club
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
    assert await nombre(cliente, 4) == (404, "No encontramos este club")
    assert db.get(Club, 4) is not None
    piarapp.clubes.append(quitado)
    hora.avanzar(minutes=16)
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
