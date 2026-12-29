"""Lo que la base de datos impide por su cuenta (DAT-8)."""

import pytest
from sqlalchemy import delete, func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Club, Combate, Participante, Robot, Torneo
from app.utils import reloj


@pytest.fixture
def tablas(db: Session) -> Session:
    """Torneos 1 (club 1, tres robots) y 2 (club 2), en directo."""
    ahora = reloj.ahora()
    fechas = {"fecha_creacion": ahora, "fecha_actualizacion": ahora}
    for club in (1, 2):
        db.add(Club(id=club, nombre="Club", visible=True, fecha_actualizacion=ahora))
    db.flush()
    for robot, club in ((1, 1), (2, 1), (3, 1), (4, 1), (9, 2)):
        db.add(Robot(id=robot, club_id=club, nombre=f"r{robot}", nombre_clave=f"r{robot}", **fechas))
    for club in (1, 2):
        db.add(
            Torneo(
                id=club, club_id=club, nombre="T", nombre_clave="t", estado="en_directo", version=1, **fechas
            )
        )
    db.flush()
    for robot in (1, 2, 3):
        db.add(Participante(id=robot, torneo_id=1, club_id=1, robot_id=robot))
    db.add(Participante(id=9, torneo_id=2, club_id=2, robot_id=9))
    db.flush()
    db.add(Combate(torneo_id=1, ronda=1, posicion=0, rival_1_id=1, ganador_id=1))
    db.add(Combate(torneo_id=1, ronda=1, posicion=1, rival_1_id=2, rival_2_id=3))
    db.add(Combate(torneo_id=1, ronda=2, posicion=0, rival_1_id=1))
    db.commit()
    return db


FECHAS = "now(), now()"
IMPOSIBLES = {
    "dos en directo": f"INSERT INTO torneos VALUES (3, 1, 'X', 'x', 'en_directo', 1, {FECHAS}, NULL)",
    "nombre repetido": f"INSERT INTO torneos VALUES (3, 1, 'T', 't', 'finalizado', 1, {FECHAS}, now())",
    "estado inventado": "UPDATE torneos SET estado = 'borrador' WHERE id = 1",
    "finalizado sin fecha": "UPDATE torneos SET estado = 'finalizado' WHERE id = 1",
    "nombre vacío": "UPDATE torneos SET nombre = '' WHERE id = 1",
    "robot de otro club": "INSERT INTO participantes VALUES (10, 1, 1, 9)",
    "participante de otro club": "INSERT INTO participantes VALUES (10, 1, 2, 9)",
    "robot repetido": "INSERT INTO participantes VALUES (10, 1, 1, 1)",
    "sin ficha ni nombre": "INSERT INTO participantes VALUES (10, 1, 1, NULL)",
    "rival de otro torneo": "UPDATE combates SET rival_2_id = 9 WHERE ronda = 2",
    "contra sí mismo": "UPDATE combates SET rival_2_id = 1 WHERE ronda = 2",
    "ganar sin rival": "UPDATE combates SET ganador_id = 1 WHERE ronda = 2",
    "gana quien no combate": "UPDATE combates SET ganador_id = 1 WHERE ronda = 1 AND posicion = 1",
    "gana otro con un sitio vacío": "UPDATE combates SET ganador_id = 2 WHERE ronda = 1 AND posicion = 0",
    "pase sin decidir": "UPDATE combates SET ganador_id = NULL WHERE ronda = 1 AND posicion = 0",
    "combate vacío": "INSERT INTO combates VALUES (1, 1, 2)",
    "mismo sitio": "INSERT INTO combates VALUES (1, 2, 0)",
    "borrar un robot que compite": "DELETE FROM robots WHERE id = 1",
}


@pytest.mark.parametrize("orden", IMPOSIBLES.values(), ids=IMPOSIBLES.keys())
def test_lo_imposible(tablas: Session, orden: str) -> None:
    with pytest.raises(IntegrityError):
        tablas.execute(text(orden))


def test_lo_posible(tablas: Session) -> None:
    tablas.execute(text("UPDATE participantes SET nombre = 'x' WHERE torneo_id = 1"))
    tablas.execute(text("UPDATE torneos SET estado = 'finalizado', fecha_finalizacion = now() WHERE id = 1"))
    tablas.execute(text(f"INSERT INTO torneos VALUES (3, 1, 'X', 'x', 'en_directo', 1, {FECHAS}, NULL)"))
    # Sin su ficha, el participante sigue
    tablas.execute(delete(Robot).where(Robot.id == 1))
    fila = tablas.execute(text("SELECT robot_id, club_id, nombre FROM participantes WHERE id = 1")).one()
    assert tuple(fila) == (None, 1, "x")
    # Un torneo se lleva su cuadro, y no los robots
    tablas.execute(delete(Torneo).where(Torneo.id == 1))
    assert tablas.scalar(select(func.count()).select_from(Combate)) == 0
    assert list(tablas.scalars(select(Participante.id))) == [9]
    assert list(tablas.scalars(select(Robot.id).order_by(Robot.id))) == [2, 3, 4, 9]
