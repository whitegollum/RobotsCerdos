"""Ensamblado de la aplicación."""

import logging

from fastapi import FastAPI

from app.config import settings
from app.errores import registrar_errores
from app.origen import ComprobarOrigen
from app.registro import SinParametros
from app.routes import auth, clubes, salud

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logging.getLogger("uvicorn.access").addFilter(SinParametros())

app = FastAPI(
    title="Robots Cerdos Voladores",
    openapi_url="/api/openapi.json",
    # La página de Swagger carga su código de una CDN (SEG-15)
    docs_url=None,
    redoc_url=None,
)
registrar_errores(app)
app.add_middleware(ComprobarOrigen, origen=settings.public_url)
app.include_router(salud.router, prefix="/api")
app.include_router(auth.router, prefix="/api/auth")
app.include_router(clubes.router, prefix="/api/clubes")
