"""Quién puede gestionar qué club."""

from collections.abc import AsyncIterator, Iterator

import pytest
from fastapi import APIRouter, Depends, FastAPI
from fastapi.dependencies.models import Dependant
from fastapi.routing import APIRoute, iter_route_contexts
from httpx import ASGITransport, AsyncClient
from sqlalchemy.orm import Session

from app.database.sesion import get_db
from app.dependencies import requiere_admin
from app.errores import registrar_errores
from app.main import app
from tests.conftest import ORIGEN, EntrarComo

# Todo lo que no está aquí exige administrar el club de la URL (ORG-9)
PUBLICAS = {
    "GET /api/health",
    "GET /api/auth/entrar",
    "GET /api/auth/vuelta",
    "GET /api/auth/sesion",
    "POST /api/auth/salir",
    "GET /api/clubes",
    "GET /api/clubes/{club_id}",
    "GET /api/clubes/{club_id}/robots",
    "GET /api/clubes/{club_id}/robots/{robot_id}/marcador",
    "GET /api/clubes/{club_id}/torneos",
    "GET /api/clubes/{club_id}/torneos/en-directo",
    "GET /api/clubes/{club_id}/torneos/{torneo_id}",
    "GET /uploads/robots/{archivo}",
}


def _dependencias(d: Dependant) -> Iterator[object]:
    for hija in d.dependencies:
        yield hija.call
        yield from _dependencias(hija)


def operaciones(aplicacion: FastAPI) -> dict[str, bool]:
    """Cada operación, y si exige administrar el club."""
    encontradas = {}
    for ruta in iter_route_contexts(aplicacion.routes):
        original = ruta.original_route
        if isinstance(original, APIRoute):
            protegida = requiere_admin in _dependencias(ruta.dependant)
            for metodo in ruta.methods or set():
                encontradas[f"{metodo} {ruta.path}"] = protegida
    return encontradas


def sin_proteger(aplicacion: FastAPI) -> set[str]:
    return {o for o, protegida in operaciones(aplicacion).items() if not protegida}


def test_toda_operacion_se_protege_o_es_publica() -> None:
    assert sin_proteger(app) == PUBLICAS


def test_la_comprobacion_detecta_una_ruta_olvidada() -> None:
    falsa = FastAPI()
    router = APIRouter()
    router.add_api_route("/clubes/{club_id}/olvidada", lambda club_id: None, methods=["DELETE"])
    router.add_api_route(
        "/clubes/{club_id}/bien",
        lambda club_id: None,
        methods=["DELETE"],
        dependencies=[Depends(requiere_admin)],
    )
    falsa.include_router(router, prefix="/api")
    assert operaciones(falsa) == {
        "DELETE /api/clubes/{club_id}/olvidada": False,
        "DELETE /api/clubes/{club_id}/bien": True,
    }


@pytest.fixture
async def gestion(cliente: AsyncClient, db: Session) -> AsyncIterator[AsyncClient]:
    """001 aún no tiene operaciones de gestión: se prueba el permiso en una mínima."""
    minima = FastAPI()
    registrar_errores(minima)
    minima.add_api_route(
        "/clubes/{club_id}", lambda: "hecho", methods=["POST"], dependencies=[Depends(requiere_admin)]
    )
    minima.dependency_overrides[get_db] = lambda: db
    async with AsyncClient(transport=ASGITransport(minima), base_url=ORIGEN, cookies=cliente.cookies) as c:
        yield c


VISITANTE, ANA, LUIS, MARTA, PABLO, EVA = None, 12, 13, 14, 15, 16


@pytest.mark.parametrize(
    ("quien", "club_1", "club_4", "inexistente"),
    [
        (VISITANTE, 401, 401, 401),
        (ANA, 200, 403, 404),  # administra el 1 y es socia del 4
        (LUIS, 403, 403, 404),  # socio del 1
        (MARTA, 200, 200, 404),  # superadministradora
        (PABLO, 403, 403, 404),  # sin clubes
        (EVA, 403, 200, 404),  # administra el 4
    ],
)
async def test_matriz_de_permisos(
    cliente: AsyncClient,
    gestion: AsyncClient,
    entrar_como: EntrarComo,
    quien: int | None,
    club_1: int,
    club_4: int,
    inexistente: int,
) -> None:
    entrar_como(quien)
    gestion.cookies = cliente.cookies
    codigos = [(await gestion.post(f"/clubes/{c}")).status_code for c in (1, 4, 99)]
    assert codigos == [club_1, club_4, inexistente]


async def test_una_cookie_inventada_no_vale(gestion: AsyncClient) -> None:
    gestion.cookies.set("__Host-sesion", "inventada")
    r = await gestion.post("/clubes/1")
    assert (r.status_code, r.json()["detail"]) == (401, "Tu sesión ha terminado. Vuelve a entrar.")
