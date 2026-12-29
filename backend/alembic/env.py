"""Alembic toma la conexión de la configuración de la aplicación, no de alembic.ini."""

from sqlalchemy import create_engine, pool

from alembic import context
from app.config import settings
from app.models import Base

# Las pruebas pasan aquí la dirección de una base recién creada
url = context.config.attributes.get("url", settings.database_url)

if context.is_offline_mode():
    context.configure(url=url, target_metadata=Base.metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    engine = create_engine(url, poolclass=pool.NullPool, hide_parameters=True)
    with engine.connect() as conexion:
        context.configure(connection=conexion, target_metadata=Base.metadata)
        with context.begin_transaction():
            context.run_migrations()
