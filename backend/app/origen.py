from starlette.datastructures import Headers
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

_LECTURA = {"GET", "HEAD", "OPTIONS"}


class ComprobarOrigen:
    """Rechaza los cambios que no vienen de esta web, porque la sesión va en una cookie (SEG-17)."""

    def __init__(self, app: ASGIApp, origen: str) -> None:
        self.app = app
        self.origen = origen

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if (
            scope["type"] == "http"
            and scope["method"] not in _LECTURA
            and Headers(scope=scope).get("origin") != self.origen
        ):
            respuesta = JSONResponse({"detail": "Esta petición no viene de la web de Robots"}, 403)
            await respuesta(scope, receive, send)
            return
        await self.app(scope, receive, send)
