import logging
from collections.abc import Collection, Sequence

from psycopg.errors import UniqueViolation
from sqlalchemy import exists, func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, aliased

from app.errores import Conflicto, NoEncontrado, ReglaIncumplida
from app.models import Combate, EstadoTorneo, Participante, Robot, Torneo
from app.schemas.robot import MarcadorResponse, RobotCreate, RobotUpdate
from app.services import club_service, foto_service
from app.utils import nombres, reloj

logger = logging.getLogger(__name__)

# La lista se devuelve entera: este es su límite (API-9, D-11)
MAXIMO_POR_CLUB = 500

_YA_NO_ESTA = "Alguno de los robots elegidos ya no existe. Revisa la lista."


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


def marcador(db: Session, club_id: int, robot_id: int) -> MarcadorResponse:
    """Lo que ha hecho en los torneos del club. Pasar de ronda sin combatir no es ganar (RF-612)."""
    obtener(db, club_id, robot_id)
    posterior = aliased(Combate)
    gana = Combate.ganador_id == Participante.id
    es_final = ~exists().where(posterior.torneo_id == Combate.torneo_id, posterior.ronda > Combate.ronda)
    victorias, derrotas, titulos = db.execute(
        select(func.count().filter(gana), func.count().filter(~gana), func.count().filter(gana, es_final))
        .select_from(Participante)
        .join(
            Combate,
            (Combate.torneo_id == Participante.torneo_id)
            & or_(Combate.rival_1_id == Participante.id, Combate.rival_2_id == Participante.id),
        )
        .where(
            Participante.robot_id == robot_id,
            Participante.club_id == club_id,
            Combate.ganador_id.is_not(None),
            Combate.rival_2_id.is_not(None),
        )
    ).one()
    return MarcadorResponse(victorias=victorias, derrotas=derrotas, titulos=titulos)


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
        retirar_foto(db, anterior)
    return robot


def borrar(db: Session, club_id: int, robot_id: int, usuario_id: int) -> None:
    robot = obtener(db, club_id, robot_id, bloquear=True)
    # Con la fila bloqueada: un torneo que lo estuviera sorteando ya ha terminado de guardarse
    if db.scalar(
        select(Participante.id)
        .join(Torneo, Torneo.id == Participante.torneo_id)
        .where(Participante.robot_id == robot_id, Torneo.estado == EstadoTorneo.EN_DIRECTO)
    ):
        raise ReglaIncumplida(
            f"«{robot.nombre}» compite en el torneo en directo. Podrás borrarlo cuando termine."
        )
    foto = robot.foto
    db.delete(robot)
    db.commit()
    logger.info("El usuario %s ha borrado el robot %s del club %s", usuario_id, robot_id, club_id)
    if foto:
        retirar_foto(db, foto)


def retirar_foto(db: Session, foto: str) -> None:
    """Elimina el archivo si ya no lo usa ninguna ficha ni ningún torneo (RF-210)."""
    en_uso = or_(exists().where(Robot.foto == foto), exists().where(Participante.foto == foto))
    if not db.scalar(select(en_uso)):
        foto_service.eliminar(foto)


def reunir(
    db: Session, club_id: int, ids: Collection[int], nuevos: Sequence[str], *, minimo: int, maximo: int
) -> list[Robot]:
    """Los robots de un torneo, sin repetir y bloqueados para que no se borren.

    Crea las fichas que falten, sin commit: lo hace quien llama.
    """
    por_clave = {nombres.clave(n): n for n in reversed(nuevos)}
    existentes = select(Robot.nombre_clave, Robot.id).where(Robot.club_id == club_id)
    todas = {clave: id_ for clave, id_ in db.execute(existentes)}
    elegidos = set(ids) | {todas[c] for c in por_clave if c in todas}
    faltan = {clave: nombre for clave, nombre in por_clave.items() if clave not in todas}
    cuantos = len(elegidos) + len(faltan)
    if not minimo <= cuantos <= maximo:
        raise ReglaIncumplida(f"Un torneo necesita entre {minimo} y {maximo} robots. Has elegido {cuantos}.")
    if len(todas) + len(faltan) > MAXIMO_POR_CLUB:
        raise ReglaIncumplida(f"Un club puede tener {MAXIMO_POR_CLUB} robots como mucho")
    if not elegidos <= set(todas.values()):
        raise NoEncontrado(_YA_NO_ESTA)

    if faltan:
        ahora = reloj.ahora()
        db.execute(
            insert(Robot)
            .values(
                [
                    {
                        "club_id": club_id,
                        "nombre": nombre,
                        "nombre_clave": clave,
                        "fecha_creacion": ahora,
                        "fecha_actualizacion": ahora,
                    }
                    for clave, nombre in faltan.items()
                ]
            )
            # Si alguien acaba de crear esa ficha, se usa la suya
            .on_conflict_do_nothing(index_elements=[Robot.club_id, Robot.nombre_clave])
        )
    robots = list(
        db.scalars(
            select(Robot)
            .where(Robot.club_id == club_id, or_(Robot.id.in_(elegidos), Robot.nombre_clave.in_(faltan)))
            .order_by(Robot.id)
            .with_for_update(read=True, key_share=True)
        )
    )
    if len(robots) != cuantos:
        raise NoEncontrado(_YA_NO_ESTA)
    return robots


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
