from collections.abc import Iterator

import pytest
from httpx import AsyncClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database.sesion import get_db
from app.main import app


async def test_con_la_base_disponible(cliente: AsyncClient) -> None:
    r = await cliente.get("/api/health")
    assert (r.status_code, r.json()) == (200, {"estado": "bien", "base_de_datos": True, "piarapp": None})


@pytest.fixture
def base_caida(cliente: AsyncClient) -> Iterator[None]:
    # Puerto 1: nadie escucha
    roto = create_engine("postgresql+psycopg://x@127.0.0.1:1/x", connect_args={"connect_timeout": 2})
    with Session(roto) as sesion:
        app.dependency_overrides[get_db] = lambda: sesion
        yield


async def test_con_la_base_caida(cliente: AsyncClient, base_caida: None) -> None:
    r = await cliente.get("/api/health")
    assert (r.status_code, r.json()) == (503, {"estado": "mal", "base_de_datos": False, "piarapp": None})
