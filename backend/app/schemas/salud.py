from typing import Literal

from pydantic import BaseModel


class SaludResponse(BaseModel):
    estado: Literal["bien", "mal"]
    base_de_datos: bool
