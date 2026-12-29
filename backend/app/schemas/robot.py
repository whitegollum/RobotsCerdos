from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from app.utils import nombres

LARGO_MAXIMO = 60


def _nombre(texto: str) -> str:
    return nombres.limpiar(texto, LARGO_MAXIMO)


NombreRobot = Annotated[str, AfterValidator(_nombre)]


class RobotCreate(BaseModel):
    nombre: NombreRobot


class RobotUpdate(RobotCreate):
    """Lo único que se edita. La foto tiene su propia operación."""


def _direccion(foto: str | None) -> str | None:
    return f"/uploads/robots/{foto}" if foto else None


# Se rellena con el nombre del archivo
FotoUrl = Annotated[str | None, AfterValidator(_direccion)]


class RobotResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre: str
    foto_url: Annotated[FotoUrl, Field(validation_alias="foto")]
