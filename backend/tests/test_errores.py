import logging
from collections.abc import AsyncIterator

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from pydantic import BaseModel, Field

from app.errores import Conflicto, NoEncontrado, ReglaIncumplida, registrar_errores


class Datos(BaseModel):
    clave: str = Field(max_length=3)


@pytest.fixture
async def cliente_errores() -> AsyncIterator[AsyncClient]:
    """Aplicación mínima: comprueba los manejadores sin añadir rutas a la de verdad."""
    app = FastAPI()
    registrar_errores(app)

    @app.get("/{caso}")
    def fallar(caso: str) -> None:
        raise {
            "regla": ReglaIncumplida("Hacen falta al menos 3 robots"),
            "no-encontrado": NoEncontrado("No encontramos este torneo"),
            "conflicto": Conflicto("El cuadro ha cambiado"),
        }.get(caso, RuntimeError("detalle interno"))

    @app.post("/datos")
    def recibir(datos: Datos) -> None: ...

    # raise_app_exceptions=False: interesa lo que recibe quien llama, no la excepción
    transporte = ASGITransport(app, raise_app_exceptions=False)
    async with AsyncClient(transport=transporte, base_url="https://robots.test") as c:
        yield c


@pytest.mark.parametrize(
    ("caso", "codigo", "detalle"),
    [
        ("regla", 400, "Hacen falta al menos 3 robots"),
        ("no-encontrado", 404, "No encontramos este torneo"),
        ("conflicto", 409, "El cuadro ha cambiado"),
        ("inesperado", 500, "Ha ocurrido un error. Inténtalo de nuevo."),
    ],
)
async def test_errores(cliente_errores: AsyncClient, caso: str, codigo: int, detalle: str) -> None:
    r = await cliente_errores.get(f"/{caso}")
    assert (r.status_code, r.json()) == (codigo, {"detail": detalle})


async def test_validacion_sin_los_valores_recibidos(
    cliente_errores: AsyncClient, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.INFO):
        r = await cliente_errores.post("/datos", json={"clave": "secretisima"})
    assert r.status_code == 422
    assert r.json()["detail"][0]["loc"] == ["body", "clave"]
    assert "Datos no válidos en POST /datos" in caplog.text
    assert "secretisima" not in r.text + caplog.text


async def test_ruta_y_metodo_desconocidos_en_espanol(cliente: AsyncClient) -> None:
    r = await cliente.get("/api/no-existe")
    assert (r.status_code, r.json()["detail"]) == (404, "No encontramos lo que buscas")
    r = await cliente.post("/api/health")
    assert (r.status_code, r.json()["detail"]) == (405, "Esta operación no está disponible")
    assert "GET" in r.headers["allow"]
