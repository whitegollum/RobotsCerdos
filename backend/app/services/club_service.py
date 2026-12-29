"""Copia local de los clubes de PiarApp (ORG-11)."""

import logging
from datetime import datetime, timedelta
from threading import Lock

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.errores import NoEncontrado, PiarAppNoDisponible
from app.models import Club
from app.services import piarapp
from app.utils import reloj

logger = logging.getLogger(__name__)

VIGENCIA = timedelta(minutes=15)
ESPERA_ENTRE_INTENTOS = timedelta(minutes=1)

# En memoria porque hay un único proceso de API
_renovando = Lock()
_ultimo_intento: datetime | None = None


def obtener(db: Session, club_id: int) -> Club:
    club = db.get(Club, club_id)
    renovar_si_hace_falta(db, urgente=club is None)
    club = db.get(Club, club_id, populate_existing=True)
    if club and club.visible:
        return club
    if club is None and not _hay_copia(db):
        # Aún no se ha podido leer la lista: no se puede decir que el club no existe
        raise PiarAppNoDisponible
    raise NoEncontrado("No encontramos este club")


def visibles(db: Session) -> list[Club]:
    renovar_si_hace_falta(db)
    return list(db.scalars(select(Club).where(Club.visible).order_by(Club.nombre, Club.id)))


def renovar_si_hace_falta(db: Session, urgente: bool = False) -> None:
    """Si es urgente, no basta con que la copia sea reciente y se espera a quien la esté renovando."""
    if not urgente and _es_reciente(db):
        return
    if not _renovando.acquire(blocking=urgente):
        return
    try:
        _renovar(db)
    finally:
        _renovando.release()


def _renovar(db: Session) -> None:
    global _ultimo_intento
    ahora = reloj.ahora()
    if _ultimo_intento and ahora - _ultimo_intento < ESPERA_ENTRE_INTENTOS:
        return
    _ultimo_intento = ahora
    try:
        recibidos = {c.club_id: c for c in piarapp.clubes()}
    except PiarAppNoDisponible:
        # Ya está anotado. Se sigue con la copia que haya
        return

    copia = {c.id: c for c in db.scalars(select(Club))}
    for club_id, recibido in recibidos.items():
        club = copia.get(club_id)
        if club is None:
            club = Club(id=club_id)
            db.add(club)
            logger.info("Club nuevo: %s", club_id)
        club.nombre = recibido.nombre
        club.logo_url = _logo(recibido.logo_url)
        club.visible = True
        club.fecha_actualizacion = ahora
    for club_id, club in copia.items():
        if club_id not in recibidos and club.visible:
            club.visible = False
            logger.warning("El club %s ya no está en PiarApp: se oculta y se conservan sus datos", club_id)
    db.commit()


def _logo(direccion: str | None) -> str | None:
    """Solo desde PiarApp, que es lo único que deja cargar la política de contenido de nginx."""
    return direccion if direccion and direccion.startswith(f"{settings.piarapp_url}/") else None


def _es_reciente(db: Session) -> bool:
    ultima = db.scalar(select(func.max(Club.fecha_actualizacion)))
    return ultima is not None and reloj.ahora() - ultima <= VIGENCIA


def _hay_copia(db: Session) -> bool:
    return db.scalar(select(Club.id).limit(1)) is not None
