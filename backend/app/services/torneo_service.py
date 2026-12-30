"""Crear, dirigir y cerrar torneos.

Los bloqueos se toman siempre en el orden club, torneo, robots: así dos operaciones no se esperan
mutuamente.
"""

import logging
from collections.abc import Sequence
from random import SystemRandom

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session

from app.errores import Conflicto, NoEncontrado, ReglaIncumplida
from app.models import Club, Combate, EstadoTorneo, Participante, Robot, Torneo
from app.schemas.torneo import (
    LARGO_MAXIMO,
    CombateResponse,
    ParticipanteResponse,
    Sitio,
    TorneoCreate,
    TorneoMarcar,
    TorneoResponse,
    TorneoResumen,
)
from app.services import club_service, cuadro, robot_service
from app.services.cuadro import Cuadro
from app.utils import nombres, reloj

logger = logging.getLogger(__name__)

MINIMO_ROBOTS = 3
MAXIMO_ROBOTS = 64

_CAMBIADO = "El cuadro ha cambiado mientras lo mirabas. Comprueba cómo está ahora."


# ---------- Lecturas ----------


def en_directo(db: Session, club_id: int) -> TorneoResponse | None:
    club_service.obtener(db, club_id)
    torneo = _en_directo(db, club_id)
    return _detalle(db, torneo) if torneo else None


def detalle(db: Session, club_id: int, torneo_id: int) -> TorneoResponse:
    return _detalle(db, _obtener(db, club_id, torneo_id))


def finalizados(db: Session, club_id: int, limite: int, antes_de: int | None) -> list[TorneoResumen]:
    """Del más reciente al más antiguo. En un club se crean de uno en uno: el orden es el de su id."""
    club_service.obtener(db, club_id)
    consulta = select(Torneo).where(Torneo.club_id == club_id, Torneo.estado == EstadoTorneo.FINALIZADO)
    if antes_de is not None:
        consulta = consulta.where(Torneo.id < antes_de)
    torneos = db.scalars(consulta.order_by(Torneo.id.desc()).limit(limite)).all()
    campeones = _campeones(db, [t.id for t in torneos])
    return [
        TorneoResumen(
            id=t.id,
            nombre=t.nombre,
            fecha_creacion=t.fecha_creacion,
            fecha_finalizacion=t.fecha_finalizacion,
            campeon=campeones.get(t.id),
        )
        for t in torneos
        if t.fecha_finalizacion
    ]


def nombre_libre(db: Session, club_id: int, pedido: str | None) -> str:
    """El nombre pedido, o el que se propone si está vacío o ya se usó (RF-302)."""
    nombre = pedido or f"Torneo {club_service.obtener(db, club_id).nombre}"[:LARGO_MAXIMO].rstrip()
    ocupadas = set(db.scalars(select(Torneo.nombre_clave).where(Torneo.club_id == club_id)))
    return nombres.numerar(nombre, ocupadas, LARGO_MAXIMO)


# ---------- Crear ----------


def crear(db: Session, club_id: int, datos: TorneoCreate, usuario_id: int) -> TorneoResponse:
    # De dos altas a la vez en el club, la segunda ya ve lo que hizo la primera
    db.execute(select(Club.id).where(Club.id == club_id).with_for_update(key_share=True))
    anterior = _en_directo(db, club_id, bloquear=True)
    if anterior and anterior.id != datos.finalizar_id:
        raise Conflicto(f"«{anterior.nombre}» está en directo. Confirma que quieres finalizarlo.")
    nombre = nombre_libre(db, club_id, datos.nombre)
    if datos.nombre and nombre != datos.nombre:
        raise Conflicto(f"Ya hay un torneo que se llama «{datos.nombre}»")
    robots = robot_service.reunir(
        db, club_id, datos.robot_ids, datos.nuevos, minimo=MINIMO_ROBOTS, maximo=MAXIMO_ROBOTS
    )

    if anterior:
        _cerrar(db, anterior)
        # La base de datos no admite dos en directo ni un instante
        db.flush()
    ahora = reloj.ahora()
    torneo = Torneo(
        club_id=club_id,
        nombre=nombre,
        nombre_clave=nombres.clave(nombre),
        estado=EstadoTorneo.EN_DIRECTO,
        version=1,
        fecha_creacion=ahora,
        fecha_actualizacion=ahora,
    )
    db.add(torneo)
    db.flush()
    participantes = [
        Participante(torneo_id=torneo.id, club_id=club_id, robot_id=r.id, dibujo=r.id) for r in robots
    ]
    db.add_all(participantes)
    db.flush()
    sorteado = cuadro.sortear([p.id for p in participantes], SystemRandom())
    for combate in sorteado.values():
        combate.torneo_id = torneo.id
    db.add_all(sorteado.values())
    db.flush()

    respuesta = _detalle(db, torneo)
    db.commit()
    if anterior:
        _anotar(usuario_id, "ha finalizado", datos.finalizar_id, club_id)
    _anotar(usuario_id, "ha creado", respuesta.id, club_id)
    return respuesta


# ---------- Dirigir y cerrar ----------


def marcar(db: Session, club_id: int, torneo_id: int, datos: TorneoMarcar, usuario_id: int) -> TorneoResponse:
    torneo = _obtener(db, club_id, torneo_id, bloquear=True)
    if torneo.estado == EstadoTorneo.FINALIZADO:
        raise Conflicto("Este torneo ya ha terminado")
    actual = _cuadro(db, torneo_id)
    combate = actual.get((datos.ronda, datos.posicion))
    if combate is None:
        raise NoEncontrado("No encontramos este combate")
    # Antes que la versión: la segunda de una doble pulsación llega con la antigua
    if combate.ganador_id == datos.ganador_id and not cuadro.es_pase(combate):
        return _detalle(db, torneo)
    if datos.version != torneo.version:
        raise Conflicto(_CAMBIADO)
    if cuadro.se_perderian(actual, combate) and not datos.confirmado:
        raise Conflicto("Se perderían resultados posteriores. Confirma que quieres corregir este.")

    accion = "ha marcado" if combate.ganador_id is None else "ha corregido"
    cuadro.marcar(actual, combate, datos.ganador_id)
    _cambiado(torneo)
    db.flush()
    respuesta = _detalle(db, torneo)
    db.commit()
    donde = f"{accion} el combate {datos.ronda}-{datos.posicion} (gana {datos.ganador_id}) en"
    _anotar(usuario_id, donde, torneo_id, club_id)
    return respuesta


def finalizar(db: Session, club_id: int, torneo_id: int, version: int, usuario_id: int) -> TorneoResponse:
    torneo = _obtener(db, club_id, torneo_id, bloquear=True)
    if torneo.estado == EstadoTorneo.FINALIZADO:
        return _detalle(db, torneo)
    # Lo que se avisó al confirmar (combates pendientes, campeón) tiene que seguir siendo cierto
    if version != torneo.version:
        raise Conflicto(_CAMBIADO)
    _cerrar(db, torneo)
    db.flush()
    respuesta = _detalle(db, torneo)
    db.commit()
    _anotar(usuario_id, "ha finalizado", torneo_id, club_id)
    return respuesta


def borrar(db: Session, club_id: int, torneo_id: int, usuario_id: int) -> None:
    torneo = _obtener(db, club_id, torneo_id, bloquear=True)
    if torneo.estado == EstadoTorneo.EN_DIRECTO:
        raise ReglaIncumplida("Este torneo está en directo. Finalízalo antes de borrarlo.")
    fotos = db.scalars(select(Participante.foto).where(Participante.torneo_id == torneo_id)).all()
    db.delete(torneo)
    db.commit()
    _anotar(usuario_id, "ha borrado", torneo_id, club_id)
    for foto in fotos:
        if foto:
            robot_service.retirar_foto(db, foto)


# ---------- Piezas ----------


def _obtener(db: Session, club_id: int, torneo_id: int, *, bloquear: bool = False) -> Torneo:
    consulta = select(Torneo).where(Torneo.id == torneo_id, Torneo.club_id == club_id)
    if bloquear:
        consulta = consulta.with_for_update().execution_options(populate_existing=True)
    torneo = db.scalar(consulta)
    if torneo is None:
        raise NoEncontrado("No encontramos este torneo")
    return torneo


def _en_directo(db: Session, club_id: int, *, bloquear: bool = False) -> Torneo | None:
    consulta = select(Torneo).where(Torneo.club_id == club_id, Torneo.estado == EstadoTorneo.EN_DIRECTO)
    if bloquear:
        consulta = consulta.with_for_update().execution_options(populate_existing=True)
    return db.scalar(consulta)


def _cuadro(db: Session, torneo_id: int) -> Cuadro:
    orden = (Combate.ronda, Combate.posicion)
    return cuadro.montar(db.scalars(select(Combate).where(Combate.torneo_id == torneo_id).order_by(*orden)))


def _cambiado(torneo: Torneo) -> None:
    torneo.version += 1
    torneo.fecha_actualizacion = reloj.ahora()


def _cerrar(db: Session, torneo: Torneo) -> None:
    """Desde aquí, los cambios en las fichas ya no le afectan (DAT-14)."""
    competidores = db.execute(
        select(Participante, Robot)
        .join(Robot, Robot.id == Participante.robot_id)
        .where(Participante.torneo_id == torneo.id, Participante.nombre.is_(None))
        .order_by(Robot.id)
        # Nadie cambia un nombre o una foto mientras se copian
        .with_for_update(read=True, of=Robot)
        .execution_options(populate_existing=True)
    )
    for participante, robot in competidores:
        participante.nombre = robot.nombre
        participante.foto = robot.foto
    _cambiado(torneo)
    torneo.estado = EstadoTorneo.FINALIZADO
    torneo.fecha_finalizacion = torneo.fecha_actualizacion


def _detalle(db: Session, torneo: Torneo) -> TorneoResponse:
    actual = _cuadro(db, torneo.id)
    reales = [c for c in actual.values() if not cuadro.es_pase(c)]
    siguiente = cuadro.siguiente(actual) if torneo.estado == EstadoTorneo.EN_DIRECTO else None
    return TorneoResponse(
        id=torneo.id,
        nombre=torneo.nombre,
        estado=EstadoTorneo(torneo.estado),
        version=torneo.version,
        fecha_creacion=torneo.fecha_creacion,
        fecha_finalizacion=torneo.fecha_finalizacion,
        participantes=_participantes(db, torneo.id),
        combates=[
            CombateResponse(
                ronda=c.ronda,
                posicion=c.posicion,
                rival_1_id=c.rival_1_id,
                rival_2_id=c.rival_2_id,
                ganador_id=c.ganador_id,
                es_pase=cuadro.es_pase(c),
                se_perderian=[Sitio.model_validate(p) for p in cuadro.se_perderian(actual, c)],
            )
            for c in actual.values()
        ],
        siguiente=Sitio.model_validate(siguiente) if siguiente else None,
        campeon_id=cuadro.campeon(actual),
        disputados=sum(c.ganador_id is not None for c in reales),
        total=len(reales),
    )


def _participantes(db: Session, torneo_id: int) -> list[ParticipanteResponse]:
    """Con el nombre y la foto de la ficha, o los guardados al finalizar (RF-206, RF-317)."""
    filas = db.execute(
        select(
            Participante.id,
            func.coalesce(Participante.dibujo, Participante.id),
            Participante.nombre,
            Participante.foto,
            Robot.nombre,
            Robot.foto,
        )
        .outerjoin(Robot, Robot.id == Participante.robot_id)
        .where(Participante.torneo_id == torneo_id)
        .order_by(Participante.id)
    )
    return [
        ParticipanteResponse(
            id=id_, nombre=guardado, foto_url=foto_guardada, foto_mini_url=foto_guardada, dibujo=dibujo
        )
        if guardado is not None
        else ParticipanteResponse(id=id_, nombre=nombre, foto_url=foto, foto_mini_url=foto, dibujo=dibujo)
        for id_, dibujo, guardado, foto_guardada, nombre, foto in filas
    ]


def _campeones(db: Session, torneo_ids: Sequence[int]) -> dict[int, str | None]:
    """El ganador del último combate de cada torneo."""
    finales = (
        select(Combate.torneo_id, Combate.ganador_id)
        .where(Combate.torneo_id.in_(torneo_ids))
        .ext(distinct_on(Combate.torneo_id))
        .order_by(Combate.torneo_id, Combate.ronda.desc())
        .subquery()
    )
    filas = db.execute(
        select(finales.c.torneo_id, Participante.nombre).join(
            Participante, Participante.id == finales.c.ganador_id
        )
    )
    return {torneo_id: nombre for torneo_id, nombre in filas}


def _anotar(usuario_id: int, que: str, torneo_id: int | None, club_id: int) -> None:
    logger.info("El usuario %s %s el torneo %s del club %s", usuario_id, que, torneo_id, club_id)
