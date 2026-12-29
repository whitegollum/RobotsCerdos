"""Ensamblado de la aplicación."""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.config import settings
from app.errores import registrar_errores
from app.origen import ComprobarOrigen
from app.registro import SinParametros
from app.routes import auth, clubes, robots, salud, torneos
from app.services import foto_service

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logging.getLogger("uvicorn.access").addFilter(SinParametros())


@asynccontextmanager
async def arranque(_: FastAPI) -> AsyncIterator[None]:
    foto_service.comprobar_carpeta()
    foto_service.completar_minis()
    yield


app = FastAPI(
    title="Robots Cerdos Voladores",
    openapi_url="/api/openapi.json",
    # La página de Swagger carga su código de una CDN (SEG-15)
    docs_url=None,
    redoc_url=None,
    lifespan=arranque,
)
registrar_errores(app)
app.add_middleware(ComprobarOrigen, origen=settings.public_url)
app.include_router(salud.router, prefix="/api")
app.include_router(auth.router, prefix="/api/auth")
app.include_router(clubes.router, prefix="/api/clubes")
app.include_router(robots.router, prefix="/api/clubes/{club_id}/robots")
app.include_router(torneos.router, prefix="/api/clubes/{club_id}/torneos")
app.include_router(robots.router_fotos)
