"""Lo que responde PiarApp. Los campos nuevos se ignoran (contracts/peticion-piarapp.md)."""

from typing import Annotated, Literal

from pydantic import BaseModel, Field

from app.models import Rol

# Los identificadores se guardan como enteros de PostgreSQL
Identificador = Annotated[int, Field(ge=1, le=2_147_483_647)]


class Pertenencia(BaseModel):
    club_id: Identificador
    # Texto libre: un rol que no se conoce no invalida la respuesta
    rol: str


class Identidad(BaseModel):
    usuario_id: Identificador
    activo: Literal[True]
    nombre: str
    es_superadmin: bool
    clubes: list[Pertenencia]

    def roles(self) -> dict[int, Rol]:
        """Un rol desconocido es «sin rol», nunca administrador (ORG-7)."""
        conocidos = {r.value for r in Rol}
        return {p.club_id: Rol(p.rol) for p in self.clubes if p.rol in conocidos}


class IdentidadInactiva(BaseModel):
    usuario_id: Identificador
    activo: Literal[False]


class ClubDePiarApp(BaseModel):
    club_id: Identificador
    nombre: str
    logo_url: str | None
