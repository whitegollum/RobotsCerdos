from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, inspect, text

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


def test_el_dibujo_se_completa_y_se_puede_volver_atras() -> None:
    """RF-611: con los datos que ya había, y sin perderlos al deshacerla."""
    url = URL_PRUEBAS.set(drivername="postgresql+psycopg", database="robots_dibujo_pruebas")
    recrear(url)
    otra = create_engine(url)
    config = Config("alembic.ini", attributes={"url": url})
    try:
        command.upgrade(config, "0004")
        with otra.begin() as c:
            c.execute(text("INSERT INTO clubes VALUES (1, 'Uno', NULL, true, now())"))
            c.execute(text("INSERT INTO robots VALUES (7, 1, 'Babe', 'babe', NULL, now(), now())"))
            c.execute(
                text("INSERT INTO torneos VALUES (3, 1, 'T', 't', 'finalizado', 1, now(), now(), now())")
            )
            c.execute(text("INSERT INTO participantes VALUES (20, 3, 1, 7, 'Babe'), (21, 3, 1, NULL, 'Ido')"))
        command.upgrade(config, "0005")
        with otra.connect() as c:
            assert c.execute(text("SELECT id, dibujo FROM participantes ORDER BY id")).all() == [
                (20, 7),
                (21, None),
            ]
        command.downgrade(config, "0004")
        with otra.connect() as c:
            assert c.scalar(text("SELECT count(*) FROM participantes")) == 2
        assert "dibujo" not in {x["name"] for x in inspect(otra).get_columns("participantes")}
    finally:
        otra.dispose()


def test_las_migraciones_coinciden_con_los_modelos(base_migrada: None) -> None:
    assert "clubes" in Base.metadata.tables
    with engine.connect() as conexion:
        contexto = MigrationContext.configure(conexion)
        assert contexto.get_current_revision() is not None
        assert compare_metadata(contexto, Base.metadata) == []
