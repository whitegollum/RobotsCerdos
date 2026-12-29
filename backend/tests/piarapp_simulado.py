"""PiarApp de mentira que cumple el contrato. Vive en tests/ y no entra en la imagen (AUT-8).

También se arranca aparte, para probar en el navegador con personas de ejemplo:

    .venv\\Scripts\\python -m uvicorn tests.piarapp_simulado:app --port 8100
"""

import base64
import hashlib
import json
import secrets
from collections.abc import Callable
from html import escape
from pathlib import Path
from typing import Any
from urllib.parse import urlencode

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse
from fastapi.security import HTTPBasic, HTTPBasicCredentials

RAIZ = Path(__file__).parents[2]
EJEMPLOS = RAIZ / "specs/001-acceso-piarapp/contracts/ejemplos"
# El de .env.example: solo sirve en local
SECRETO = "cambiame"


def ejemplo(nombre: str) -> Any:
    return json.loads((EJEMPLOS / f"{nombre}.json").read_text(encoding="utf-8"))


class PiarAppSimulado:
    def __init__(self) -> None:
        self.reiniciar()

    def reiniciar(self) -> None:
        self.personas: dict[int, dict[str, Any]] = {
            p["usuario_id"]: p for p in (ejemplo(f.stem) for f in sorted(EJEMPLOS.glob("identidad-*.json")))
        }
        self.clubes: list[dict[str, Any]] = ejemplo("clubes")
        self.codigos: dict[str, tuple[int, str, str]] = {}
        # Si se pone, responde en lugar de todas las operaciones: caídas, lentitud, respuestas raras…
        self.fallo: Callable[[], Response] | None = None
        self.llamadas: list[str] = []

    def dar_codigo(self, usuario_id: int, redirect_uri: str, code_challenge: str) -> str:
        codigo = secrets.token_urlsafe(32)
        self.codigos[codigo] = (usuario_id, redirect_uri, code_challenge)
        return codigo


piarapp = PiarAppSimulado()
app = FastAPI()


@app.middleware("http")
async def _fallar(peticion: Request, seguir: Any) -> Any:
    piarapp.llamadas.append(f"{peticion.method} {peticion.url.path}")
    return piarapp.fallo() if piarapp.fallo else await seguir(peticion)


_credenciales = HTTPBasic(auto_error=False)


def _robots(credenciales: HTTPBasicCredentials | None = Depends(_credenciales)) -> None:
    if not credenciales or (credenciales.username, credenciales.password) != ("robots", SECRETO):
        raise HTTPException(401, ejemplo("error-credenciales")["detail"])


@app.get("/api/health")
def salud() -> dict[str, str]:
    return {"status": "healthy", "service": "PiarAPP"}


@app.post("/api/sso/token", dependencies=[Depends(_robots)])
def token(datos: dict[str, str]) -> Any:
    usuario_id, redirect_uri, reto = piarapp.codigos.pop(datos["code"], (0, "", ""))
    resumen = hashlib.sha256(datos["code_verifier"].encode()).digest()
    persona = piarapp.personas.get(usuario_id)
    if (
        persona is None
        or not persona["activo"]
        or datos["grant_type"] != "authorization_code"
        or datos["redirect_uri"] != redirect_uri
        or base64.urlsafe_b64encode(resumen).rstrip(b"=").decode() != reto
    ):
        return JSONResponse(ejemplo("error-canje"), 400)
    return persona


@app.get("/api/sso/usuarios/{usuario_id}", dependencies=[Depends(_robots)])
def usuario(usuario_id: int) -> Any:
    return piarapp.personas.get(usuario_id, {"usuario_id": usuario_id, "activo": False})


@app.get("/api/sso/clubes", dependencies=[Depends(_robots)])
def clubes() -> Any:
    return piarapp.clubes


# --- Solo para el navegador ---


@app.get("/autorizar", response_class=HTMLResponse)
def autorizar(peticion: Request) -> str:
    ocultos = "".join(
        f'<input type="hidden" name="{escape(k)}" value="{escape(v)}">'
        for k, v in peticion.query_params.items()
    )
    botones = "".join(
        f'<p><button name="persona" value="{p["usuario_id"]}">'
        f"Continuar como {escape(p['nombre'])}</button></p>"
        for p in piarapp.personas.values()
        if p["activo"]
    )
    return (
        '<!doctype html><html lang="es"><meta name="viewport" content="width=device-width">'
        "<title>PiarApp simulado</title><h1>PiarApp simulado</h1><p>Entrar en Robots</p>"
        f'<form action="/autorizado">{ocultos}{botones}'
        '<p><button name="persona" value="0">Cancelar</button></p></form>'
    )


@app.get("/autorizado")
def autorizado(persona: int, redirect_uri: str, state: str, code_challenge: str) -> RedirectResponse:
    datos = {"state": state}
    if persona:
        datos["code"] = piarapp.dar_codigo(persona, redirect_uri, code_challenge)
    else:
        datos["error"] = "access_denied"
    return RedirectResponse(f"{redirect_uri}?{urlencode(datos)}", 303)


@app.get("/uploads/images/{nombre}")
def logo(nombre: str) -> FileResponse:
    return FileResponse(RAIZ / "frontend/public/logo.webp")
