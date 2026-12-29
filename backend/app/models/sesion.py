from datetime import datetime
from enum import StrEnum

from sqlalchemy import DateTime, Enum, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class Rol(StrEnum):
    """Los que da PiarApp en cada club (ORG-7)."""

    ADMINISTRADOR = "administrador"
    SOCIO = "socio"


class Sesion(Base):
    __tablename__ = "sesiones"

    id: Mapped[int] = mapped_column(primary_key=True)
    # SHA-256 del valor de la cookie, que no se guarda (SEG-6)
    token_hash: Mapped[str] = mapped_column(Text, unique=True)
    # El identificador de PiarApp (AUT-5)
    usuario_id: Mapped[int] = mapped_column(index=True)
    nombre: Mapped[str] = mapped_column(Text)
    es_superadmin: Mapped[bool]
    fecha_inicio: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    fecha_caducidad: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    # Última respuesta válida de PiarApp sobre esta persona
    ultima_comprobacion: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    # Para no insistir a un PiarApp caído
    ultimo_fallo: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    clubes: Mapped[list["SesionClub"]] = relationship(
        cascade="all, delete-orphan", passive_deletes=True, lazy="selectin"
    )

    def rol_en(self, club_id: int) -> Rol | None:
        return next((c.rol for c in self.clubes if c.club_id == club_id), None)


class SesionClub(Base):
    __tablename__ = "sesion_clubes"

    sesion_id: Mapped[int] = mapped_column(ForeignKey("sesiones.id", ondelete="CASCADE"), primary_key=True)
    # Sin clave ajena: el rol puede llegar antes que la copia del club
    club_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    rol: Mapped[Rol] = mapped_column(
        Enum(
            Rol,
            name="rol",
            native_enum=False,
            create_constraint=True,
            length=20,
            values_callable=lambda roles: [r.value for r in roles],
        )
    )
