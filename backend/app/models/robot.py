from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class Robot(Base):
    __tablename__ = "robots"
    __table_args__ = (
        # También sirve de índice por club (ORG-2)
        UniqueConstraint("club_id", "nombre_clave"),
        # Para que un torneo solo admita robots de su club (ORG-4)
        UniqueConstraint("id", "club_id"),
        CheckConstraint("char_length(nombre) BETWEEN 1 AND 60", name="nombre"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    club_id: Mapped[int] = mapped_column(ForeignKey("clubes.id"))
    nombre: Mapped[str] = mapped_column(Text)
    # nombres.clave(nombre). No es lower(): su resultado con tildes depende de cada PostgreSQL
    nombre_clave: Mapped[str] = mapped_column(Text)
    # Nombre del archivo, sin carpeta
    foto: Mapped[str | None] = mapped_column(Text)
    fecha_creacion: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    fecha_actualizacion: Mapped[datetime] = mapped_column(DateTime(timezone=True))
