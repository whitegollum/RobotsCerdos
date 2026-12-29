import os
from collections.abc import AsyncIterator, Iterator

import pytest

from tests.base_de_pruebas import obtener_url, recrear

# El entorno se fija antes de importar la aplicación, que lee la configuración al cargarse (CAL-2)
URL_PRUEBAS = obtener_url()
os.environ["ENTORNO"] = "pruebas"
os.environ["DATABASE_URL"] = URL_PRUEBAS.render_as_string(hide_password=False)
os.environ["PUBLIC_URL"] = "https://robots.test"

from alembic.config import Config  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from alembic import command  # noqa: E402
from app.database.sesion import engine, get_db  # noqa: E402
from app.main import app  # noqa: E402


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
def db(base_migrada: None) -> Iterator[Session]:
    """Sesión cuyos cambios se deshacen al terminar, aunque el código haga commit."""
    with engine.connect() as conexion:
        transaccion = conexion.begin()
        with Session(conexion, join_transaction_mode="create_savepoint") as sesion:
            yield sesion
        transaccion.rollback()


@pytest.fixture
async def cliente(db: Session) -> AsyncIterator[AsyncClient]:
    app.dependency_overrides[get_db] = lambda: db
    async with AsyncClient(transport=ASGITransport(app), base_url="https://robots.test") as c:
        yield c
    app.dependency_overrides.clear()
