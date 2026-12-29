from datetime import datetime

from sqlalchemy import DateTime, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class Club(Base):
    """Copia del club de PiarApp. Aquí no se crean ni se editan (ORG-11)."""

    __tablename__ = "clubes"

    # El identificador es el de PiarApp
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    nombre: Mapped[str] = mapped_column(Text)
    logo_url: Mapped[str | None] = mapped_column(Text)
    # False si deja de aparecer en PiarApp. Sus datos se conservan
    visible: Mapped[bool]
    fecha_actualizacion: Mapped[datetime] = mapped_column(DateTime(timezone=True))
