"""Entrar con PiarApp y salir (specs/001-acceso-piarapp/contracts/robots-auth.md)."""

import base64
import hashlib
import secrets
from typing import Annotated, Literal
from urllib.parse import quote, unquote, urlencode

from fastapi import APIRouter, Cookie, Depends, Request, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.config import settings
from app.database.sesion import get_db
from app.dependencies import COOKIE_SESION, sesion_opcional
from app.errores import PiarAppNoDisponible
from app.models import Sesion
from app.schemas.sesion import SesionResponse
from app.services import piarapp, sesion_service
from app.utils.rutas import ruta_interna

VIDA_DE_LA_ENTRADA = 10 * 60


def sin_cache(respuesta: Response) -> None:
    respuesta.headers["Cache-Control"] = "no-store"


router = APIRouter(tags=["Acceso"], dependencies=[Depends(sin_cache)])


@router.get("/entrar", status_code=status.HTTP_302_FOUND, response_class=RedirectResponse)
def entrar(volver: str | None = None) -> RedirectResponse:
    destino = ruta_interna(volver)
    if not piarapp.disponible():
        return _no_ha_entrado("no-disponible", destino)

    state = secrets.token_urlsafe(32)
    verificador = secrets.token_urlsafe(48)
    reto = base64.urlsafe_b64encode(hashlib.sha256(verificador.encode()).digest()).rstrip(b"=").decode()
    parametros = {
        "response_type": "code",
        "client_id": piarapp.CLIENTE_ID,
        "redirect_uri": piarapp.DIRECCION_DE_VUELTA,
        "state": state,
        "code_challenge": reto,
        "code_challenge_method": "S256",
    }
    respuesta = _redirigir(f"{settings.piarapp_url}/autorizar?{urlencode(parametros)}")
    # Una cookie por intento, para que dos pestañas a la vez no se estorben
    _poner_cookie(
        respuesta, _cookie_de_entrada(state), f"{verificador}.{quote(destino, safe='')}", VIDA_DE_LA_ENTRADA
    )
    return respuesta


@router.get("/vuelta", status_code=status.HTTP_302_FOUND, response_class=RedirectResponse)
def vuelta(
    peticion: Request,
    state: str = "",
    code: str | None = None,
    error: str | None = None,
    sesion_anterior: Annotated[str | None, Cookie(alias=COOKIE_SESION, include_in_schema=False)] = None,
    db: Session = Depends(get_db),
) -> RedirectResponse:
    # Que este navegador tenga la cookie de ese state es la comprobación de state
    guardado = peticion.cookies.get(_cookie_de_entrada(state))
    if not state or not guardado:
        return _no_ha_entrado("caducado", "/")

    verificador, _, codificado = guardado.partition(".")
    destino = ruta_interna(unquote(codificado))
    respuesta = _terminar_entrada(db, code, error, verificador, destino, sesion_anterior)
    _quitar_cookie(respuesta, _cookie_de_entrada(state))
    return respuesta


@router.get("/sesion", response_model=SesionResponse)
def obtener_sesion(
    sesion: Sesion | None = Depends(sesion_opcional), db: Session = Depends(get_db)
) -> SesionResponse:
    return SesionResponse(
        usuario=sesion_service.usuario(db, sesion) if sesion else None, piarapp_url=settings.piarapp_url
    )


@router.post("/salir", status_code=status.HTTP_204_NO_CONTENT)
def salir(
    respuesta: Response,
    token: Annotated[str | None, Cookie(alias=COOKIE_SESION, include_in_schema=False)] = None,
    db: Session = Depends(get_db),
) -> None:
    if token:
        sesion_service.cerrar(db, token)
    _quitar_cookie(respuesta, COOKIE_SESION)


def _terminar_entrada(
    db: Session, code: str | None, error: str | None, verificador: str, destino: str, anterior: str | None
) -> RedirectResponse:
    if error:
        return _no_ha_entrado("cancelado", destino)
    if not code:
        return _no_ha_entrado("caducado", destino)
    try:
        identidad = piarapp.canjear(code, verificador)
    except piarapp.CodigoRechazado:
        return _no_ha_entrado("caducado", destino)
    except PiarAppNoDisponible:
        return _no_ha_entrado("no-disponible", destino)

    if anterior:
        sesion_service.cerrar(db, anterior)
    respuesta = _redirigir(destino)
    duracion = int(sesion_service.DURACION.total_seconds())
    _poner_cookie(respuesta, COOKIE_SESION, sesion_service.crear(db, identidad), duracion)
    return respuesta


def _no_ha_entrado(
    motivo: Literal["cancelado", "caducado", "no-disponible"], volver: str
) -> RedirectResponse:
    return _redirigir(f"/entrar?{urlencode({'error': motivo, 'volver': volver})}")


def _redirigir(destino: str) -> RedirectResponse:
    # sin_cache no llega a las respuestas que se crean aquí
    return RedirectResponse(destino, status.HTTP_302_FOUND, headers={"Cache-Control": "no-store"})


def _cookie_de_entrada(state: str) -> str:
    return f"__Host-entrada-{state}"


def _poner_cookie(respuesta: Response, nombre: str, valor: str, segundos: int) -> None:
    respuesta.set_cookie(
        nombre, valor, max_age=segundos, path="/", secure=True, httponly=True, samesite="lax"
    )


def _quitar_cookie(respuesta: Response, nombre: str) -> None:
    respuesta.delete_cookie(nombre, path="/", secure=True, httponly=True, samesite="lax")
