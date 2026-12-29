"""Sesión y permisos: el único sitio donde se decide quién puede qué (ORG-5)."""

from typing import Annotated

from fastapi import Cookie, Depends, Path
from sqlalchemy.orm import Session

from app.database.sesion import get_db
from app.errores import NoIdentificado, SinPermiso
from app.models import Rol, Sesion
from app.services import club_service, sesion_service

COOKIE_SESION = "__Host-sesion"

ClubId = Annotated[int, Path(ge=1, le=2_147_483_647)]


def sesion_opcional(
    token: Annotated[str | None, Cookie(alias=COOKIE_SESION, include_in_schema=False)] = None,
    db: Session = Depends(get_db),
) -> Sesion | None:
    return sesion_service.obtener(db, token) if token else None


def usuario_actual(sesion: Sesion | None = Depends(sesion_opcional)) -> Sesion:
    if sesion is None:
        raise NoIdentificado
    return sesion


def requiere_admin(
    club_id: ClubId, sesion: Sesion = Depends(usuario_actual), db: Session = Depends(get_db)
) -> Sesion:
    """Administrador del club de la URL, o superadministrador (ORG-8)."""
    club_service.obtener(db, club_id)
    if not sesion.es_superadmin and sesion.rol_en(club_id) != Rol.ADMINISTRADOR:
        raise SinPermiso("Hace falta ser administrador de este club")
    return sesion
