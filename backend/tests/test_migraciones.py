from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, inspect

from alembic import command
from app.database.sesion import engine
from app.models import Base
from tests.base_de_pruebas import recrear
from tests.conftest import URL_PRUEBAS


def test_se_aplican_y_se_deshacen_desde_una_base_vacia() -> None:
    url = URL_PRUEBAS.set(drivername="postgresql+psycopg", database="robots_desde_cero_pruebas")
    recrear(url)
    otra = create_engine(url)
    config = Config("alembic.ini", attributes={"url": url})
    try:
        assert inspect(otra).get_table_names() == []
        command.upgrade(config, "head")
        assert set(inspect(otra).get_table_names()) == {"alembic_version", *Base.metadata.tables}
        command.downgrade(config, "base")
        assert inspect(otra).get_table_names() == ["alembic_version"]
    finally:
        otra.dispose()


def test_las_migraciones_coinciden_con_los_modelos(base_migrada: None) -> None:
    assert "clubes" in Base.metadata.tables
    with engine.connect() as conexion:
        contexto = MigrationContext.configure(conexion)
        assert contexto.get_current_revision() is not None
        assert compare_metadata(contexto, Base.metadata) == []
