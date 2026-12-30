from datetime import datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from app.models import EstadoTorneo
from app.schemas.robot import FotoMiniUrl, FotoUrl, NombreRobot
from app.utils import nombres

LARGO_MAXIMO = 80

Id = Annotated[int, Field(ge=1, le=2_147_483_647)]


def _nombre(texto: str | None) -> str | None:
    """Vacío es que lo elija la aplicación (RF-302)."""
    return nombres.limpiar(texto, LARGO_MAXIMO) if texto and texto.strip() else None


NombreTorneo = Annotated[str | None, AfterValidator(_nombre)]


class TorneoCreate(BaseModel):
    nombre: NombreTorneo = None
    robot_ids: list[Id] = Field(default=[], max_length=500)
    # Los que ya tengan ficha usan la suya
    nuevos: list[NombreRobot] = Field(default=[], max_length=500)
    # El torneo en directo que la persona ha aceptado finalizar (RF-307)
    finalizar_id: Id | None = None


class TorneoMarcar(BaseModel):
    ronda: int = Field(ge=1, le=6)
    posicion: int = Field(ge=0, le=31)
    ganador_id: Id
    version: Id
    # Acepta perder los resultados posteriores (RF-312)
    confirmado: bool = False


class TorneoFinalizar(BaseModel):
    version: Id


class Sitio(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    ronda: int
    posicion: int


class CombateResponse(Sitio):
    rival_1_id: int | None
    rival_2_id: int | None
    ganador_id: int | None
    # El primer rival pasa de ronda sin combatir
    es_pase: bool
    # Los resultados que anularía corregir este
    se_perderian: list[Sitio]


class ParticipanteResponse(BaseModel):
    id: int
    nombre: str
    foto_url: FotoUrl
    foto_mini_url: FotoMiniUrl
    # De él sale el dibujo de un robot sin foto, el mismo que en su ficha (RF-611)
    dibujo: int


class TorneoResponse(BaseModel):
    id: int
    nombre: str
    estado: EstadoTorneo
    version: int
    fecha_creacion: datetime
    fecha_finalizacion: datetime | None
    participantes: list[ParticipanteResponse]
    combates: list[CombateResponse]
    siguiente: Sitio | None
    campeon_id: int | None
    disputados: int
    total: int


class TorneoResumen(BaseModel):
    id: int
    nombre: str
    fecha_creacion: datetime
    fecha_finalizacion: datetime
    campeon: str | None


class NombreLibre(BaseModel):
    nombre: str
