"""Excepciones de dominio y su traducción a HTTP, en un solo sitio (ARQ-3)."""

import logging
from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

logger = logging.getLogger(__name__)


class ErrorDeDominio(Exception):
    """El mensaje se enseña a la persona: sin términos técnicos."""

    codigo = HTTPStatus.BAD_REQUEST

    def __init__(self, mensaje: str) -> None:
        super().__init__(mensaje)
        self.mensaje = mensaje


class ReglaIncumplida(ErrorDeDominio):
    codigo = HTTPStatus.BAD_REQUEST


class NoEncontrado(ErrorDeDominio):
    codigo = HTTPStatus.NOT_FOUND


class NoIdentificado(ErrorDeDominio):
    codigo = HTTPStatus.UNAUTHORIZED

    def __init__(self) -> None:
        super().__init__("Tu sesión ha terminado. Vuelve a entrar.")


class SinPermiso(ErrorDeDominio):
    codigo = HTTPStatus.FORBIDDEN


class PiarAppNoDisponible(ErrorDeDominio):
    codigo = HTTPStatus.SERVICE_UNAVAILABLE

    def __init__(self) -> None:
        super().__init__("PiarApp no está disponible ahora mismo")


class Conflicto(ErrorDeDominio):
    codigo = HTTPStatus.CONFLICT


# Lo que el framework responde en inglés por su cuenta
_TEXTOS = {
    HTTPStatus.NOT_FOUND: "No encontramos lo que buscas",
    HTTPStatus.METHOD_NOT_ALLOWED: "Esta operación no está disponible",
}


def _respuesta(codigo: int, detalle: object, cabeceras: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse({"detail": detalle}, status_code=codigo, headers=cabeceras)


def registrar_errores(app: FastAPI) -> None:
    @app.exception_handler(ErrorDeDominio)
    def dominio(_: Request, error: ErrorDeDominio) -> JSONResponse:
        return _respuesta(error.codigo, error.mensaje)

    @app.exception_handler(HTTPException)
    def http(_: Request, error: HTTPException) -> JSONResponse:
        codigo = HTTPStatus(error.status_code)
        detalle = error.detail
        if detalle == codigo.phrase:
            detalle = _TEXTOS.get(codigo, detalle)
        return _respuesta(codigo, detalle, dict(error.headers) if error.headers else None)

    @app.exception_handler(RequestValidationError)
    def validacion(peticion: Request, error: RequestValidationError) -> JSONResponse:
        # Ni se vuelve a leer el cuerpo ni se copian los valores recibidos (API-7)
        errores = [{"loc": e["loc"], "msg": e["msg"], "type": e["type"]} for e in error.errors()]
        logger.info("Datos no válidos en %s %s: %s", peticion.method, peticion.url.path, errores)
        return _respuesta(HTTPStatus.UNPROCESSABLE_ENTITY, errores)

    @app.exception_handler(Exception)
    def inesperado(peticion: Request, _: Exception) -> JSONResponse:
        # La traza la escribe el servidor: Starlette vuelve a lanzar la excepción después de responder
        logger.error("Error interno en %s %s", peticion.method, peticion.url.path)
        return _respuesta(HTTPStatus.INTERNAL_SERVER_ERROR, "Ha ocurrido un error. Inténtalo de nuevo.")
