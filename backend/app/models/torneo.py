from datetime import datetime
from enum import StrEnum

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class EstadoTorneo(StrEnum):
    EN_DIRECTO = "en_directo"
    FINALIZADO = "finalizado"


class Torneo(Base):
    __tablename__ = "torneos"
    __table_args__ = (
        UniqueConstraint("club_id", "nombre_clave"),
        # Para que los participantes sean del mismo club (ORG-4)
        UniqueConstraint("id", "club_id"),
        CheckConstraint("char_length(nombre) BETWEEN 1 AND 80", name="nombre"),
        CheckConstraint("estado IN ('en_directo', 'finalizado')", name="estado"),
        CheckConstraint(
            "(estado = 'finalizado') = (fecha_finalizacion IS NOT NULL)", name="fecha_finalizacion"
        ),
        Index(
            "uq_torneos_en_directo", "club_id", unique=True, postgresql_where=text("estado = 'en_directo'")
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    club_id: Mapped[int] = mapped_column(ForeignKey("clubes.id"))
    nombre: Mapped[str] = mapped_column(Text)
    # nombres.clave(nombre), como en los robots
    nombre_clave: Mapped[str] = mapped_column(Text)
    estado: Mapped[str] = mapped_column(Text)
    # Sube con cada cambio: quien envía otra está viendo un cuadro antiguo (DAT-15)
    version: Mapped[int]
    fecha_creacion: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    fecha_actualizacion: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    fecha_finalizacion: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Participante(Base):
    """Un robot en un torneo.

    Con «nombre» vacío mandan el nombre y la foto de la ficha. Con él, los guardados aquí,
    aunque no haya foto.
    """

    __tablename__ = "participantes"
    __table_args__ = (
        UniqueConstraint("id", "torneo_id"),
        UniqueConstraint("torneo_id", "robot_id"),
        ForeignKeyConstraint(["torneo_id", "club_id"], ["torneos.id", "torneos.club_id"], ondelete="CASCADE"),
        ForeignKeyConstraint(
            ["robot_id", "club_id"], ["robots.id", "robots.club_id"], ondelete="SET NULL (robot_id)"
        ),
        # Impide también borrar la ficha de un robot que compite (RF-208)
        CheckConstraint("robot_id IS NOT NULL OR nombre IS NOT NULL", name="nombre"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    torneo_id: Mapped[int]
    club_id: Mapped[int]
    robot_id: Mapped[int | None] = mapped_column(index=True)
    nombre: Mapped[str | None] = mapped_column(Text)
    foto: Mapped[str | None] = mapped_column(Text)
    # El número de su robot, que aquí sobrevive a la ficha. Vacío si ya se había borrado al añadirse
    dibujo: Mapped[int | None]


class Combate(Base):
    """Un sitio del cuadro. Si en la primera ronda falta el segundo rival, el primero pasa sin combatir."""

    __tablename__ = "combates"
    __table_args__ = (
        ForeignKeyConstraint(["rival_1_id", "torneo_id"], ["participantes.id", "participantes.torneo_id"]),
        ForeignKeyConstraint(["rival_2_id", "torneo_id"], ["participantes.id", "participantes.torneo_id"]),
        ForeignKeyConstraint(["ganador_id", "torneo_id"], ["participantes.id", "participantes.torneo_id"]),
        CheckConstraint("ronda >= 1 AND posicion >= 0", name="sitio"),
        CheckConstraint("rival_1_id <> rival_2_id", name="rivales"),
        # Con un simple «=», un rival vacío daría por bueno a cualquier ganador
        CheckConstraint(
            "ganador_id IS NULL OR ganador_id IS NOT DISTINCT FROM rival_1_id"
            " OR ganador_id IS NOT DISTINCT FROM rival_2_id",
            name="ganador",
        ),
        CheckConstraint(
            "CASE WHEN ronda = 1"
            " THEN rival_1_id IS NOT NULL AND (rival_2_id IS NOT NULL OR ganador_id IS NOT NULL)"
            " ELSE ganador_id IS NULL OR (rival_1_id IS NOT NULL AND rival_2_id IS NOT NULL) END",
            name="pase",
        ),
    )

    torneo_id: Mapped[int] = mapped_column(ForeignKey("torneos.id", ondelete="CASCADE"), primary_key=True)
    ronda: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    posicion: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    rival_1_id: Mapped[int | None]
    rival_2_id: Mapped[int | None]
    ganador_id: Mapped[int | None]
