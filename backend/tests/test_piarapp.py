"""Cliente de PiarApp contra el simulado, que responde con los ejemplos del contrato."""

import logging
from collections.abc import Callable

import httpx
import pytest
from fastapi import Response
from fastapi.responses import JSONResponse

from app.errores import PiarAppNoDisponible
from app.models import Rol
from app.schemas.piarapp import Identidad
from app.services import piarapp as cliente
from tests.piarapp_simulado import PiarAppSimulado, ejemplo


def _agotar_tiempo() -> Response:
    raise httpx.ReadTimeout("tiempo agotado")


def _sin_red() -> Response:
    raise httpx.ConnectError("sin red")


CAIDAS: list[tuple[str, Callable[[], Response]]] = [
    ("sin red", _sin_red),
    ("tiempo agotado", _agotar_tiempo),
    ("500", lambda: Response("<h1>Error</h1>", 500)),
    ("sin configurar", lambda: JSONResponse(ejemplo("error-sin-configurar"), 400)),
    ("credenciales", lambda: JSONResponse(ejemplo("error-credenciales"), 401)),
    ("versión sin la función", lambda: JSONResponse({"detail": "Not Found"}, 404)),
    ("redirección", lambda: Response(status_code=302, headers={"Location": "/"})),
    ("página en vez de datos", lambda: Response("<!doctype html>", 200)),
    ("datos incompletos", lambda: JSONResponse({"usuario_id": 12, "activo": True})),
    ("sin decir si está activa", lambda: JSONResponse({"usuario_id": 12})),
]


def test_hay_ejemplos(piarapp: PiarAppSimulado) -> None:
    assert len(piarapp.personas) == 6
    assert len(piarapp.clubes) == 2


def test_identidad_con_sus_roles() -> None:
    ana = cliente.identidad(12)
    assert ana is not None
    assert ana.nombre == "Ana García"
    assert ana.roles() == {1: Rol.ADMINISTRADOR, 4: Rol.SOCIO}


@pytest.mark.parametrize("usuario_id", [17, 999])
def test_persona_inactiva_o_inexistente(usuario_id: int) -> None:
    assert cliente.identidad(usuario_id) is None


def test_rol_desconocido_es_sin_rol_y_los_campos_nuevos_se_ignoran(piarapp: PiarAppSimulado) -> None:
    piarapp.personas[12] |= {
        "telefono": "600",
        "clubes": [{"club_id": 1, "rol": "Administrador"}, {"club_id": 4, "rol": "socio", "desde": 2020}],
    }
    ana = cliente.identidad(12)
    assert ana is not None
    assert ana.roles() == {4: Rol.SOCIO}
    assert "telefono" not in Identidad.model_fields


@pytest.mark.parametrize(("nombre", "fallo"), CAIDAS, ids=[c[0] for c in CAIDAS])
def test_todo_fallo_es_piarapp_no_disponible(
    piarapp: PiarAppSimulado, nombre: str, fallo: Callable[[], Response]
) -> None:
    piarapp.fallo = fallo
    with pytest.raises(PiarAppNoDisponible):
        cliente.identidad(12)
    with pytest.raises(PiarAppNoDisponible):
        cliente.clubes()
    assert cliente.ultima_llamada_correcta() is False


def test_un_problema_de_configuracion_se_anota_como_error(
    piarapp: PiarAppSimulado, caplog: pytest.LogCaptureFixture
) -> None:
    piarapp.fallo = lambda: JSONResponse({}, 401)
    with pytest.raises(PiarAppNoDisponible):
        cliente.identidad(12)
    piarapp.fallo = lambda: Response(status_code=503)
    with pytest.raises(PiarAppNoDisponible):
        cliente.identidad(12)
    niveles = [r.levelno for r in caplog.records if r.name == "app.services.piarapp"]
    assert niveles == [logging.ERROR, logging.WARNING]


def test_el_registro_no_lleva_datos_de_personas(
    piarapp: PiarAppSimulado, caplog: pytest.LogCaptureFixture
) -> None:
    piarapp.personas[12] |= {"es_superadmin": "Ana García"}
    with caplog.at_level(logging.DEBUG), pytest.raises(PiarAppNoDisponible):
        cliente.identidad(12)
    assert "no cumple el contrato" in caplog.text
    assert "Ana" not in caplog.text


def test_no_acepta_los_datos_de_otra_persona(piarapp: PiarAppSimulado) -> None:
    piarapp.personas[13] = piarapp.personas[14]
    with pytest.raises(PiarAppNoDisponible):
        cliente.identidad(13)


def test_lista_de_clubes_vacia_es_un_fallo(piarapp: PiarAppSimulado) -> None:
    assert [c.club_id for c in cliente.clubes()] == [1, 4]
    piarapp.clubes = []
    with pytest.raises(PiarAppNoDisponible):
        cliente.clubes()
