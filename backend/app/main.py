"""Ensamblado de la aplicación."""

import logging

from fastapi import FastAPI

from app.errores import registrar_errores
from app.routes import salud

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

app = FastAPI(
    title="Robots Cerdos Voladores",
    openapi_url="/api/openapi.json",
    # La página de Swagger carga su código de una CDN (SEG-15)
    docs_url=None,
    redoc_url=None,
)
registrar_errores(app)
app.include_router(salud.router, prefix="/api")
