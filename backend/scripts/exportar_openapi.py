"""Escribe openapi.json, de donde salen los tipos del frontal.

Se ejecuta desde backend/ al cambiar la API:

    .venv\\Scripts\\python -m scripts.exportar_openapi
"""

import json
import os
from pathlib import Path

ARCHIVO = Path(__file__).parents[1] / "openapi.json"


def contenido() -> str:
    from app.main import app

    return json.dumps(app.openapi(), ensure_ascii=False, indent=2) + "\n"


if __name__ == "__main__":
    # La aplicación no arranca sin configuración, pero aquí no se conecta a nada
    os.environ.setdefault("ENTORNO", "local")
    os.environ.setdefault("DATABASE_URL", "postgresql://localhost/robots")
    os.environ.setdefault("PUBLIC_URL", "http://localhost:5190")
    os.environ.setdefault("PIARAPP_URL", "http://localhost:8100")
    os.environ.setdefault("PIARAPP_CLIENT_SECRET", "")
    ARCHIVO.write_text(contenido(), encoding="utf-8", newline="\n")
