import asyncio
import os
from collections.abc import AsyncIterator, Callable, Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from tests.base_de_pruebas import obtener_url, recrear
from tests.piarapp_simulado import SECRETO, PiarAppSimulado
from tests.piarapp_simulado import app as app_piarapp
from tests.piarapp_simulado import piarapp as simulado

# El entorno se fija antes de importar la aplicación, que lee la configuración al cargarse (CAL-2)
URL_PRUEBAS = obtener_url()
ORIGEN = "https://robots.test"
os.environ["ENTORNO"] = "pruebas"
os.environ["DATABASE_URL"] = URL_PRUEBAS.render_as_string(hide_password=False)
os.environ["PUBLIC_URL"] = ORIGEN
os.environ["PIARAPP_URL"] = "https://app2.cerdosvoladores.org"
os.environ["PIARAPP_API_URL"] = "http://piarapp"
os.environ["PIARAPP_CLIENT_SECRET"] = SECRETO

import httpx  # noqa: E402
from alembic.config import Config  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import delete  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from alembic import command  # noqa: E402
from app.config import settings  # noqa: E402
from app.database.sesion import SessionLocal, engine, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Club, Robot, Torneo  # noqa: E402
from app.schemas.piarapp import Identidad  # noqa: E402
from app.services import club_service, sesion_service  # noqa: E402
from app.services import piarapp as cliente_piarapp  # noqa: E402
from app.utils import reloj  # noqa: E402


class _HaciaElSimulado(httpx.BaseTransport):
    """Une el cliente síncrono de la aplicación con el simulado, sin red."""

    def handle_request(self, request: httpx.Request) -> httpx.Response:
        async def pedir() -> httpx.Response:
            respuesta = await ASGITransport(app_piarapp).handle_async_request(request)
            cuerpo = await respuesta.aread()
            return httpx.Response(respuesta.status_code, headers=respuesta.headers, content=cuerpo)

        return asyncio.run(pedir())


type EntrarComo = Callable[[int | None], None]


class Reloj:
    def __init__(self) -> None:
        self.hora = datetime(2027, 1, 15, 10, tzinfo=UTC)

    def __call__(self) -> datetime:
        return self.hora

    def avanzar(self, **tiempo: float) -> None:
        self.hora += timedelta(**tiempo)


@pytest.fixture(autouse=True)
def piarapp(monkeypatch: pytest.MonkeyPatch) -> PiarAppSimulado:
    """PiarApp simulado, recién puesto y sin nada recordado de otra prueba."""
    simulado.reiniciar()
    actual = cliente_piarapp._cliente
    monkeypatch.setattr(
        cliente_piarapp,
        "_cliente",
        httpx.Client(transport=_HaciaElSimulado(), base_url=actual.base_url, auth=actual.auth),
    )
    monkeypatch.setattr(cliente_piarapp, "_ultima_llamada_correcta", None)
    monkeypatch.setattr(club_service, "_ultimo_intento", None)
    return simulado


@pytest.fixture(autouse=True)
def fotos(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> Path:
    """Carpeta de fotos propia de cada prueba."""
    monkeypatch.setattr(settings, "carpeta_fotos", tmp_path)
    return tmp_path


@pytest.fixture
def hora(monkeypatch: pytest.MonkeyPatch) -> Reloj:
    r = Reloj()
    monkeypatch.setattr(reloj, "ahora", r)
    return r


@pytest.fixture(scope="session")
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture(scope="session")
def base_migrada() -> Iterator[None]:
    recrear(URL_PRUEBAS)
    command.upgrade(Config("alembic.ini"), "head")
    yield
    engine.dispose()


@pytest.fixture
def db(base_migrada: None, monkeypatch: pytest.MonkeyPatch) -> Iterator[Session]:
    """Sesión cuyos cambios se deshacen al terminar, aunque el código haga commit."""
    with engine.connect() as conexion:
        transaccion = conexion.begin()
        with Session(conexion, join_transaction_mode="create_savepoint") as sesion:
            # En otro hilo no se vería lo que hay en esta transacción
            monkeypatch.setattr(club_service, "_en_segundo_plano", lambda: club_service._renovar(sesion))
            yield sesion
        transaccion.rollback()


@pytest.fixture
def club_real(base_migrada: None) -> Iterator[int]:
    """Lo que hacen dos conexiones a la vez no cabe en la transacción de «db»: se limpia a mano."""
    club_id = 1000
    with SessionLocal() as db:
        db.add(Club(id=club_id, nombre="De paso", visible=True, fecha_actualizacion=reloj.ahora()))
        db.commit()
    yield club_id
    with SessionLocal() as db:
        db.execute(delete(Torneo).where(Torneo.club_id == club_id))
        db.execute(delete(Robot).where(Robot.club_id == club_id))
        db.execute(delete(Club).where(Club.id == club_id))
        db.commit()


@pytest.fixture
async def cliente(db: Session) -> AsyncIterator[AsyncClient]:
    app.dependency_overrides[get_db] = lambda: db
    async with AsyncClient(transport=ASGITransport(app), base_url=ORIGEN, headers={"Origin": ORIGEN}) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def entrar_como(cliente: AsyncClient, db: Session, piarapp: PiarAppSimulado) -> EntrarComo:
    """Deja al cliente con la sesión de una persona de ejemplo, o sin ninguna."""

    def entrar(usuario_id: int | None) -> None:
        cliente.cookies.clear()
        if usuario_id is not None:
            identidad = Identidad.model_validate(piarapp.personas[usuario_id])
            cliente.cookies.set("__Host-sesion", sesion_service.crear(db, identidad))

    return entrar
