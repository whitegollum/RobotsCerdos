"""Consigue un PostgreSQL para las pruebas: el que se indique o uno portátil y desechable."""

import logging
import os
import tempfile

import psycopg
from psycopg import sql
from sqlalchemy import URL, make_url

SUFIJO = "_pruebas"


def _portatil() -> URL:
    from pgserver import get_server  # type: ignore[attr-defined]

    # Se apaga al salir, cuando pytest ya ha cerrado la salida: sus mensajes darían error
    logging.getLogger("pgserver").setLevel(logging.WARNING)
    carpeta = tempfile.mkdtemp(prefix="robots_pg_")
    servidor = get_server(carpeta, cleanup_mode="delete")
    return make_url(servidor.get_uri()).set(database=f"robots{SUFIJO}")


def obtener_url() -> URL:
    indicada = os.environ.get("DATABASE_URL_PRUEBAS")
    url = make_url(indicada) if indicada else _portatil()
    exigir_base_de_pruebas(url)
    return url


def exigir_base_de_pruebas(url: URL) -> None:
    """Las pruebas borran la base entera: nunca puede ser la de trabajo."""
    if not (url.database or "").endswith(SUFIJO):
        raise RuntimeError(f"La base de datos de pruebas debe terminar en {SUFIJO}")


def recrear(url: URL) -> None:
    """Deja la base vacía, creándola de nuevo."""
    exigir_base_de_pruebas(url)
    nombre = sql.Identifier(url.database or "")
    mantenimiento = url.set(drivername="postgresql", database="postgres")
    with psycopg.connect(mantenimiento.render_as_string(hide_password=False), autocommit=True) as conexion:
        conexion.execute(sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(nombre))
        conexion.execute(sql.SQL("CREATE DATABASE {}").format(nombre))
