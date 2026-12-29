from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from app.utils import nombres

LARGO_MAXIMO = 60


def _nombre(texto: str) -> str:
    return nombres.limpiar(texto, LARGO_MAXIMO)


class RobotCreate(BaseModel):
    nombre: Annotated[str, AfterValidator(_nombre)]


class RobotUpdate(RobotCreate):
    """Lo único que se edita. La foto tiene su propia operación."""


def _direccion(foto: str | None) -> str | None:
    return f"/uploads/robots/{foto}" if foto else None


class RobotResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre: str
    foto_url: Annotated[str | None, Field(validation_alias="foto"), AfterValidator(_direccion)]
