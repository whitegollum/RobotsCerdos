from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from app.utils import fotos, nombres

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


def _direccion_mini(foto: str | None) -> str | None:
    return _direccion(fotos.mini(foto)) if foto else None


# Se rellenan con el nombre del archivo
FotoUrl = Annotated[str | None, AfterValidator(_direccion)]
FotoMiniUrl = Annotated[str | None, AfterValidator(_direccion_mini)]


class RobotResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre: str
    foto_url: Annotated[FotoUrl, Field(validation_alias="foto")]
    # Para listas y cuadros
    foto_mini_url: Annotated[FotoMiniUrl, Field(validation_alias="foto")]


class MarcadorResponse(BaseModel):
    victorias: int
    derrotas: int
    titulos: int
