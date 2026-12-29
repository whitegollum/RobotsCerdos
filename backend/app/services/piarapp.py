"""Único archivo que llama a PiarApp (AUT-4)."""

import logging

import httpx
from pydantic import TypeAdapter, ValidationError

from app.config import settings
from app.errores import PiarAppNoDisponible
from app.schemas.piarapp import ClubDePiarApp, Identidad, IdentidadInactiva

logger = logging.getLogger(__name__)

CLIENTE_ID = "robots"
DIRECCION_DE_VUELTA = f"{settings.public_url}/api/auth/vuelta"

_ESPERA_CORTA = 3.0

_cliente = httpx.Client(
    base_url=settings.piarapp_api_url,
    auth=(CLIENTE_ID, settings.piarapp_client_secret),
    timeout=5.0,
)
_persona: TypeAdapter[Identidad | IdentidadInactiva] = TypeAdapter(Identidad | IdentidadInactiva)
_clubes = TypeAdapter(list[ClubDePiarApp])
_ultima_llamada_correcta: bool | None = None


class CodigoRechazado(Exception):
    """El código está caducado, usado o manipulado."""


def ultima_llamada_correcta() -> bool | None:
    return _ultima_llamada_correcta


def disponible() -> bool:
    """Si responde. Se mira antes de enviar allí a nadie, para no dejarle ante un error del navegador."""
    try:
        _pedir("GET", "/api/health", timeout=_ESPERA_CORTA)
    except PiarAppNoDisponible:
        return False
    return True


def canjear(codigo: str, verificador: str) -> Identidad:
    respuesta = _pedir(
        "POST",
        "/api/sso/token",
        json={
            "grant_type": "authorization_code",
            "code": codigo,
            "redirect_uri": DIRECCION_DE_VUELTA,
            "code_verifier": verificador,
        },
        admite_400=True,
    )
    if respuesta.status_code == 400:
        raise CodigoRechazado
    persona = _leer(_persona, respuesta)
    if isinstance(persona, IdentidadInactiva):
        raise CodigoRechazado
    return persona


def identidad(usuario_id: int) -> Identidad | None:
    """Los datos actuales de la persona, o None si ya no está activa."""
    persona = _leer(_persona, _pedir("GET", f"/api/sso/usuarios/{usuario_id}"))
    if persona.usuario_id != usuario_id:
        logger.error("PiarApp ha respondido sobre otra persona al preguntar por %s", usuario_id)
        _anotar(False)
        raise PiarAppNoDisponible
    return persona if isinstance(persona, Identidad) else None


def clubes() -> list[ClubDePiarApp]:
    lista = _leer(_clubes, _pedir("GET", "/api/sso/clubes", timeout=_ESPERA_CORTA))
    if not lista:
        # Creérsela ocultaría todos los clubes
        logger.error("PiarApp ha devuelto una lista de clubes vacía")
        _anotar(False)
        raise PiarAppNoDisponible
    return lista


def _pedir(
    metodo: str,
    ruta: str,
    *,
    json: dict[str, str] | None = None,
    timeout: float = 5.0,
    admite_400: bool = False,
) -> httpx.Response:
    try:
        respuesta = _cliente.request(metodo, ruta, json=json, timeout=timeout)
    except httpx.HTTPError as error:
        logger.warning("PiarApp no responde a %s %s: %s", metodo, ruta, type(error).__name__)
        _anotar(False)
        raise PiarAppNoDisponible from error
    if respuesta.status_code == 200 or (admite_400 and respuesta.status_code == 400):
        _anotar(True)
        return respuesta
    # Un 4xx es un problema de configuración o de versión: hay que arreglarlo, no esperar
    nivel = logging.ERROR if respuesta.status_code < 500 else logging.WARNING
    logger.log(nivel, "PiarApp ha respondido %s a %s %s", respuesta.status_code, metodo, ruta)
    _anotar(False)
    raise PiarAppNoDisponible


def _leer[T](tipo: TypeAdapter[T], respuesta: httpx.Response) -> T:
    try:
        return tipo.validate_json(respuesta.content)
    except ValidationError as error:
        # Sin los valores recibidos, que son datos de personas (CFG-6)
        campos = [".".join(map(str, e["loc"])) for e in error.errors()]
        logger.error("PiarApp no cumple el contrato en %s: %s", respuesta.request.url.path, campos)
        _anotar(False)
        raise PiarAppNoDisponible from None


def _anotar(correcta: bool) -> None:
    global _ultima_llamada_correcta
    _ultima_llamada_correcta = correcta
