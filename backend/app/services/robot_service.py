import logging

from psycopg.errors import UniqueViolation
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errores import Conflicto, NoEncontrado, ReglaIncumplida
from app.models import Robot
from app.schemas.robot import RobotCreate, RobotUpdate
from app.services import club_service, foto_service
from app.utils import nombres, reloj

logger = logging.getLogger(__name__)

# La lista se devuelve entera: este es su límite (API-9, D-11)
MAXIMO_POR_CLUB = 500


def listar(db: Session, club_id: int) -> list[Robot]:
    """Sin orden alfabético: el de cada PostgreSQL trata las tildes a su manera. Lo pone el frontal."""
    club_service.obtener(db, club_id)
    return list(db.scalars(select(Robot).where(Robot.club_id == club_id).order_by(Robot.id)))


def obtener(db: Session, club_id: int, robot_id: int, *, bloquear: bool = False) -> Robot:
    consulta = select(Robot).where(Robot.id == robot_id, Robot.club_id == club_id)
    if bloquear:
        consulta = consulta.with_for_update().execution_options(populate_existing=True)
    robot = db.scalar(consulta)
    if robot is None:
        raise NoEncontrado("No encontramos este robot")
    return robot


def crear(db: Session, club_id: int, datos: RobotCreate) -> Robot:
    cuantos = db.scalar(select(func.count()).select_from(Robot).where(Robot.club_id == club_id)) or 0
    if cuantos >= MAXIMO_POR_CLUB:
        raise ReglaIncumplida(f"Un club puede tener {MAXIMO_POR_CLUB} robots como mucho")
    ahora = reloj.ahora()
    robot = Robot(club_id=club_id, fecha_creacion=ahora, fecha_actualizacion=ahora)
    db.add(robot)
    _guardar_con_nombre(db, robot, datos.nombre)
    return robot


def renombrar(db: Session, club_id: int, robot_id: int, datos: RobotUpdate) -> Robot:
    robot = obtener(db, club_id, robot_id, bloquear=True)
    robot.fecha_actualizacion = reloj.ahora()
    _guardar_con_nombre(db, robot, datos.nombre)
    return robot


def cambiar_foto(db: Session, club_id: int, robot_id: int, original: bytes) -> Robot:
    nueva = foto_service.guardar(foto_service.preparar(original))
    en_uso = False
    try:
        # Con la fila bloqueada, de dos cambios a la vez cada uno retira la foto que sustituye
        robot = obtener(db, club_id, robot_id, bloquear=True)
        anterior = robot.foto
        robot.foto = nueva
        robot.fecha_actualizacion = reloj.ahora()
        db.commit()
        en_uso = True
    finally:
        if not en_uso:
            foto_service.eliminar(nueva)
    if anterior:
        foto_service.eliminar(anterior)
    return robot


def borrar(db: Session, club_id: int, robot_id: int, usuario_id: int) -> None:
    robot = obtener(db, club_id, robot_id, bloquear=True)
    foto = robot.foto
    db.delete(robot)
    db.commit()
    logger.info("El usuario %s ha borrado el robot %s del club %s", usuario_id, robot_id, club_id)
    if foto:
        foto_service.eliminar(foto)


def _guardar_con_nombre(db: Session, robot: Robot, nombre: str) -> None:
    robot.nombre = nombre
    robot.nombre_clave = nombres.clave(nombre)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        # La única restricción de este tipo es la del nombre en el club
        if isinstance(error.orig, UniqueViolation):
            raise Conflicto(f"Ya hay un robot que se llama «{nombre}»") from None
        raise
