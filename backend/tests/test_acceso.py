"""Entrar, volver y salir."""

import logging
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi import Response
from httpx import AsyncClient
from httpx import Response as Respuesta
from sqlalchemy import func, inspect, select
from sqlalchemy.orm import Session

from app.main import app
from app.models import Sesion
from app.registro import SinParametros
from app.utils.rutas import ruta_interna
from tests.conftest import EntrarComo
from tests.piarapp_simulado import PiarAppSimulado


async def ir_a_piarapp(cliente: AsyncClient, volver: str = "/clubes/1/gestion") -> dict[str, str]:
    r = await cliente.get("/api/auth/entrar", params={"volver": volver})
    assert r.status_code == 302
    destino = urlsplit(r.headers["location"])
    assert (destino.netloc, destino.path) == ("app2.cerdosvoladores.org", "/autorizar")
    return {k: v[0] for k, v in parse_qs(destino.query).items()}


async def volver_con_codigo(
    cliente: AsyncClient, piarapp: PiarAppSimulado, parametros: dict[str, str], usuario_id: int = 12
) -> Respuesta:
    codigo = piarapp.dar_codigo(usuario_id, parametros["redirect_uri"], parametros["code_challenge"])
    return await cliente.get("/api/auth/vuelta", params={"code": codigo, "state": parametros["state"]})


def motivo(r: Respuesta) -> tuple[str, str]:
    """El error y el destino con los que se vuelve a /entrar."""
    destino = urlsplit(r.headers["location"])
    assert (r.status_code, destino.netloc, destino.path) == (302, "", "/entrar")
    p = parse_qs(destino.query)
    return p["error"][0], p["volver"][0]


def cuantas(db: Session) -> int | None:
    return db.scalar(select(func.count()).select_from(Sesion))


async def test_recorrido_completo(cliente: AsyncClient, piarapp: PiarAppSimulado, db: Session) -> None:
    parametros = await ir_a_piarapp(cliente)
    assert parametros["redirect_uri"] == "https://robots.test/api/auth/vuelta"
    assert (parametros["response_type"], parametros["client_id"]) == ("code", "robots")
    assert parametros["code_challenge_method"] == "S256"

    r = await volver_con_codigo(cliente, piarapp, parametros)
    assert (r.status_code, r.headers["location"]) == (302, "/clubes/1/gestion")
    assert r.headers["cache-control"] == "no-store"
    cookie = next(c for c in r.headers.get_list("set-cookie") if c.startswith("__Host-sesion="))
    for atributo in ("HttpOnly", "Secure", "SameSite=lax", "Path=/", "Max-Age=604800"):
        assert atributo in cookie
    assert "Domain" not in cookie
    assert [c for c in cliente.cookies if c.startswith("__Host-entrada-")] == []

    r = await cliente.get("/api/auth/sesion")
    assert r.json() == {
        "usuario": {
            "nombre": "Ana García",
            "es_superadmin": False,
            "clubes": [
                {"club_id": 1, "nombre": "Cerdos Voladores", "rol": "administrador"},
                {"club_id": 4, "nombre": "Club de ejemplo", "rol": "socio"},
            ],
        },
        "piarapp_url": "https://app2.cerdosvoladores.org",
    }
    guardado = db.scalars(select(Sesion.token_hash)).one()
    assert cliente.cookies["__Host-sesion"] not in guardado


async def test_sin_sesion(cliente: AsyncClient) -> None:
    r = await cliente.get("/api/auth/sesion")
    assert (r.status_code, r.json()["usuario"]) == (200, None)
    assert r.headers["cache-control"] == "no-store"


async def test_el_superadministrador_recibe_todos_los_clubes(
    cliente: AsyncClient,
    entrar_como: EntrarComo,
) -> None:
    entrar_como(14)
    usuario = (await cliente.get("/api/auth/sesion")).json()["usuario"]
    assert usuario["es_superadmin"] is True
    assert [(c["club_id"], c["rol"]) for c in usuario["clubes"]] == [
        (1, "administrador"),
        (4, "administrador"),
    ]


async def test_dos_pestanas_a_la_vez(cliente: AsyncClient, piarapp: PiarAppSimulado) -> None:
    una = await ir_a_piarapp(cliente, "/clubes/1")
    otra = await ir_a_piarapp(cliente, "/clubes/4")
    assert (await volver_con_codigo(cliente, piarapp, una)).headers["location"] == "/clubes/1"
    assert (await volver_con_codigo(cliente, piarapp, otra)).headers["location"] == "/clubes/4"


async def test_cancelar(cliente: AsyncClient, db: Session) -> None:
    p = await ir_a_piarapp(cliente)
    r = await cliente.get("/api/auth/vuelta", params={"error": "access_denied", "state": p["state"]})
    assert motivo(r) == ("cancelado", "/clubes/1/gestion")
    assert cuantas(db) == 0


async def test_state_ausente_o_de_otro_navegador(
    cliente: AsyncClient,
    piarapp: PiarAppSimulado,
    db: Session,
) -> None:
    p = await ir_a_piarapp(cliente)
    r = await cliente.get("/api/auth/vuelta", params={"code": "x"})
    assert motivo(r) == ("caducado", "/")
    # Alguien consigue que otra persona abra su enlace de vuelta
    cliente.cookies.clear()
    assert motivo(await volver_con_codigo(cliente, piarapp, p)) == ("caducado", "/")
    assert cuantas(db) == 0


async def test_codigo_inventado_repetido_o_de_otro_intento(
    cliente: AsyncClient,
    piarapp: PiarAppSimulado,
    db: Session,
) -> None:
    p = await ir_a_piarapp(cliente)
    r = await cliente.get("/api/auth/vuelta", params={"code": "inventado", "state": p["state"]})
    assert motivo(r) == ("caducado", "/clubes/1/gestion")
    # El state ya no sirve otra vez
    assert motivo(await volver_con_codigo(cliente, piarapp, p)) == ("caducado", "/")

    una, otra = await ir_a_piarapp(cliente), await ir_a_piarapp(cliente)
    cruzado = una | {"state": otra["state"]}
    assert motivo(await volver_con_codigo(cliente, piarapp, cruzado))[0] == "caducado"
    r = await cliente.get("/api/auth/vuelta", params={"state": una["state"]})
    assert motivo(r)[0] == "caducado"
    assert cuantas(db) == 0


async def test_persona_desactivada_no_entra(
    cliente: AsyncClient,
    piarapp: PiarAppSimulado,
    db: Session,
) -> None:
    p = await ir_a_piarapp(cliente)
    assert motivo(await volver_con_codigo(cliente, piarapp, p, 17))[0] == "caducado"
    assert cuantas(db) == 0


async def test_piarapp_caido_antes_y_durante(
    cliente: AsyncClient,
    piarapp: PiarAppSimulado,
    db: Session,
) -> None:
    p = await ir_a_piarapp(cliente)
    piarapp.fallo = lambda: Response(status_code=503)
    r = await cliente.get("/api/auth/entrar", params={"volver": "/clubes/4"})
    assert motivo(r) == ("no-disponible", "/clubes/4")
    assert motivo(await volver_con_codigo(cliente, piarapp, p)) == ("no-disponible", "/clubes/1/gestion")
    assert cuantas(db) == 0


async def test_salir_revoca_la_sesion(cliente: AsyncClient, entrar_como: EntrarComo, db: Session) -> None:
    entrar_como(12)
    copiada = cliente.cookies["__Host-sesion"]
    assert (await cliente.get("/api/auth/sesion")).json()["usuario"] is not None
    assert (await cliente.post("/api/auth/salir")).status_code == 204
    cliente.cookies.clear()
    cliente.cookies.set("__Host-sesion", copiada)
    assert (await cliente.get("/api/auth/sesion")).json()["usuario"] is None
    assert cuantas(db) == 0
    assert (await cliente.post("/api/auth/salir")).status_code == 204


async def test_entrar_otra_vez_solo_cierra_la_de_este_navegador(
    cliente: AsyncClient,
    piarapp: PiarAppSimulado,
    db: Session,
    entrar_como: EntrarComo,
) -> None:
    entrar_como(12)  # otro dispositivo
    entrar_como(12)
    await volver_con_codigo(cliente, piarapp, await ir_a_piarapp(cliente))
    assert cuantas(db) == 2


@pytest.mark.parametrize("origen", [None, "https://otra-web.com", "null", "https://robots.test.otra-web.com"])
async def test_un_cambio_desde_otra_web_se_rechaza(cliente: AsyncClient, origen: str | None) -> None:
    del cliente.headers["origin"]
    r = await cliente.post("/api/auth/salir", headers={"Origin": origen} if origen else {})
    assert (r.status_code, r.json()) == (403, {"detail": "Esta petición no viene de la web de Robots"})


@pytest.mark.parametrize(
    "ruta",
    [
        None,
        "",
        "https://otra-web.com",
        "//otra-web.com",
        "///otra-web.com",
        "/\\otra-web.com",
        "\\\\otra-web.com",
        "/\t/otra-web.com",
        "/\n/otra-web.com",
        " //otra-web.com",
        "javascript:alert(1)",
        "clubes/1",
        "/api/auth/salir",
        "/api",
        "/API/auth/entrar",
        "/" + "a" * 500,
    ],
)
def test_volver_solo_a_rutas_de_esta_web(ruta: str | None) -> None:
    assert ruta_interna(ruta) == "/"


@pytest.mark.parametrize("ruta", ["/", "/clubes/1/gestion", "/clubes/1?torneo=3#final", "/apicultura"])
def test_volver_a_rutas_propias(ruta: str) -> None:
    assert ruta_interna(ruta) == ruta


def test_nada_pide_ni_guarda_contrasenas_ni_correos(db: Session) -> None:
    textos = str(app.openapi()).lower()
    assert "/api/auth/entrar" in textos
    columnas = {
        c["name"] for t in ("sesiones", "sesion_clubes") for c in inspect(db.get_bind()).get_columns(t)
    }
    assert "usuario_id" in columnas
    for palabra in ("password", "contraseña", "contrasena", "email", "correo"):
        assert palabra not in textos
        assert not [c for c in columnas if palabra in c]


def test_el_codigo_no_llega_al_registro() -> None:
    args = ("1.2.3.4:5", "GET", "/api/auth/vuelta?code=secretisimo&state=x", "1.1", 302)
    r = logging.LogRecord("uvicorn.access", logging.INFO, "", 0, '%s - "%s %s HTTP/%s" %d', args, None)
    assert SinParametros().filter(r)
    assert r.getMessage() == '1.2.3.4:5 - "GET /api/auth/vuelta HTTP/1.1" 302'
