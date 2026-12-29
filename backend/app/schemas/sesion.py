from pydantic import BaseModel

from app.models import Rol


class ClubDeSesion(BaseModel):
    club_id: int
    nombre: str
    rol: Rol


class UsuarioDeSesion(BaseModel):
    nombre: str
    es_superadmin: bool
    # El superadministrador recibe todos los clubes, como administrador
    clubes: list[ClubDeSesion]


class SesionResponse(BaseModel):
    usuario: UsuarioDeSesion | None
    # Para enlazar a «Mi cuenta» y a la gestión de administradores
    piarapp_url: str
