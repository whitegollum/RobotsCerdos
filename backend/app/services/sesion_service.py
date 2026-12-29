"""Sesión propia de quien ha entrado con PiarApp (SEG-6, AUT-6, AUT-7)."""

import hashlib
import logging
import secrets
from datetime import datetime, timedelta

from sqlalchemy import Select, delete, select
from sqlalchemy.orm import Session

from app.errores import PiarAppNoDisponible
from app.models import Rol, Sesion, SesionClub
from app.schemas.piarapp import Identidad
from app.schemas.sesion import ClubDeSesion, UsuarioDeSesion
from app.services import club_service, piarapp
from app.utils import reloj

logger = logging.getLogger(__name__)

DURACION = timedelta(days=7)
REVISION = timedelta(minutes=15)
MARGEN_SIN_PIARAPP = timedelta(hours=4)
ESPERA_TRAS_FALLO = timedelta(minutes=1)


def crear(db: Session, identidad: Identidad) -> str:
    """Crea la sesión y devuelve el valor de la cookie, que no se puede volver a obtener."""
    ahora = reloj.ahora()
    db.execute(delete(Sesion).where(Sesion.fecha_caducidad <= ahora))
    token = secrets.token_urlsafe(32)
    sesion = Sesion(
        token_hash=_hash(token),
        usuario_id=identidad.usuario_id,
        fecha_inicio=ahora,
        fecha_caducidad=ahora + DURACION,
    )
    _aplicar(sesion, identidad, ahora)
    db.add(sesion)
    db.commit()
    logger.info("El usuario %s ha entrado", identidad.usuario_id)
    return token


def cerrar(db: Session, token: str) -> None:
    db.execute(delete(Sesion).where(Sesion.token_hash == _hash(token)))
    db.commit()


def obtener(db: Session, token: str) -> Sesion | None:
    """La sesión, con los roles comprobados en PiarApp hace 15 minutos como mucho."""
    sesion = db.scalar(_vigente(token))
    if sesion is None or not _toca_comprobar(sesion):
        return sesion

    # Con la fila bloqueada, otra petición no puede colarse con el rol antiguo mientras se comprueba
    sesion = db.scalar(_vigente(token).with_for_update().execution_options(populate_existing=True))
    if sesion is not None and _toca_comprobar(sesion):
        sesion = _comprobar(db, sesion)
    db.commit()
    return sesion


def usuario(db: Session, sesion: Sesion) -> UsuarioDeSesion:
    clubes = []
    for club in club_service.visibles(db, [c.club_id for c in sesion.clubes]):
        rol = Rol.ADMINISTRADOR if sesion.es_superadmin else sesion.rol_en(club.id)
        if rol:
            clubes.append(ClubDeSesion(club_id=club.id, nombre=club.nombre, rol=rol))
    return UsuarioDeSesion(nombre=sesion.nombre, es_superadmin=sesion.es_superadmin, clubes=clubes)


def _comprobar(db: Session, sesion: Sesion) -> Sesion | None:
    ahora = reloj.ahora()
    if sesion.ultimo_fallo is None or ahora - sesion.ultimo_fallo >= ESPERA_TRAS_FALLO:
        try:
            identidad = piarapp.identidad(sesion.usuario_id)
        except PiarAppNoDisponible:
            sesion.ultimo_fallo = ahora
        else:
            if identidad is None:
                logger.info("El usuario %s ya no está activo: se cierra su sesión", sesion.usuario_id)
                db.delete(sesion)
                return None
            _aplicar(sesion, identidad, ahora)
            return sesion

    if ahora - sesion.ultima_comprobacion <= MARGEN_SIN_PIARAPP:
        return sesion
    logger.warning("Sin PiarApp durante más de 4 horas: se cierra la sesión de %s", sesion.usuario_id)
    db.delete(sesion)
    return None


def _aplicar(sesion: Sesion, identidad: Identidad, ahora: datetime) -> None:
    sesion.nombre = identidad.nombre
    sesion.es_superadmin = identidad.es_superadmin
    sesion.ultima_comprobacion = ahora
    sesion.ultimo_fallo = None
    roles = identidad.roles()
    actuales = {c.club_id: c for c in sesion.clubes}
    for club_id, fila in actuales.items():
        if club_id not in roles:
            sesion.clubes.remove(fila)
    for club_id, rol in roles.items():
        if club_id in actuales:
            actuales[club_id].rol = rol
        else:
            sesion.clubes.append(SesionClub(club_id=club_id, rol=rol))


def _vigente(token: str) -> Select[Sesion]:
    return select(Sesion).where(Sesion.token_hash == _hash(token), Sesion.fecha_caducidad > reloj.ahora())


def _toca_comprobar(sesion: Sesion) -> bool:
    return reloj.ahora() - sesion.ultima_comprobacion > REVISION


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()
