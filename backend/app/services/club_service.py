"""Copia local de los clubes de PiarApp (ORG-11)."""

import logging
from collections.abc import Collection
from datetime import datetime, timedelta
from threading import Lock, Thread

from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session

from app.config import settings
from app.database.sesion import SessionLocal
from app.errores import NoEncontrado, PiarAppNoDisponible
from app.models import Club, EstadoTorneo, Robot, Torneo
from app.schemas.club import ClubConActividad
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
    _renovar_si_hace_falta(db, urgente=club is None)
    club = db.get(Club, club_id, populate_existing=True)
    if club and club.visible:
        return club
    if club is None and not _hay_copia(db):
        # Aún no se ha podido leer la lista: no se puede decir que el club no existe
        raise PiarAppNoDisponible
    raise NoEncontrado("No encontramos este club")


def con_actividad(db: Session, limite: int) -> list[ClubConActividad]:
    """Los clubes con algún robot o torneo. Los demás no se publican (RF-413)."""
    _renovar_si_hace_falta(db)
    en_directo = exists().where(Torneo.club_id == Club.id, Torneo.estado == EstadoTorneo.EN_DIRECTO)
    activo = or_(exists().where(Robot.club_id == Club.id), exists().where(Torneo.club_id == Club.id))
    filas = db.execute(
        select(Club, en_directo.label("en_directo"))
        .where(Club.visible, activo)
        .order_by(en_directo.desc(), Club.nombre, Club.id)
        .limit(limite)
    )
    return [
        ClubConActividad(id=club.id, nombre=club.nombre, logo_url=club.logo_url, en_directo=directo)
        for club, directo in filas
    ]


def visibles(db: Session, propios: Collection[int] = ()) -> list[Club]:
    """Los de «propios» son de quien pregunta: si alguno aún no está en la copia, se espera a tenerlo."""
    copiados = db.scalars(select(Club.id).where(Club.id.in_(propios))).all()
    _renovar_si_hace_falta(db, urgente=len(copiados) < len(set(propios)))
    return list(db.scalars(select(Club).where(Club.visible).order_by(Club.nombre, Club.id)))


def _renovar_si_hace_falta(db: Session, urgente: bool = False) -> None:
    """Solo se espera a PiarApp si es urgente. Si no, sirve la copia y se renueva aparte: lo público no
    se detiene aunque PiarApp esté caído."""
    if urgente:
        with _renovando:
            _renovar(db)
    elif not _es_reciente(db) and _toca_intentarlo():
        _en_segundo_plano()


def _en_segundo_plano() -> None:
    Thread(target=_renovar_aparte, name="renovar-clubes", daemon=True).start()


def _renovar_aparte() -> None:
    if not _renovando.acquire(blocking=False):
        return
    try:
        with SessionLocal() as db:
            _renovar(db)
    except Exception:
        # Es la frontera del hilo: nadie más lo anotaría
        logger.exception("No se ha podido renovar la copia de los clubes")
    finally:
        _renovando.release()


def _toca_intentarlo() -> bool:
    return _ultimo_intento is None or reloj.ahora() - _ultimo_intento >= ESPERA_ENTRE_INTENTOS


def _renovar(db: Session) -> None:
    global _ultimo_intento
    if not _toca_intentarlo():
        return
    _ultimo_intento = ahora = reloj.ahora()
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
