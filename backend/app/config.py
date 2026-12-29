"""Única lectura del entorno (CFG-1)."""

from pathlib import Path
from typing import Literal, Self
from urllib.parse import urlsplit

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import make_url
from sqlalchemy.exc import ArgumentError

CLAVE_DE_EJEMPLO = "cambiame"
# En la raíz del repositorio, se arranque desde donde se arranque. En Docker no existe y no se usa
ARCHIVO_ENV = Path(__file__).parents[2] / ".env"


class Settings(BaseSettings):
    # hide_input_in_errors: si algo no es válido, el error no debe enseñar la contraseña
    model_config = SettingsConfigDict(env_file=ARCHIVO_ENV, extra="ignore", hide_input_in_errors=True)

    # Si nadie lo indica se aplican las reglas más estrictas
    entorno: Literal["local", "pruebas", "produccion"] = "produccion"
    database_url: str = Field(repr=False)
    public_url: str

    @field_validator("database_url")
    @classmethod
    def _solo_postgresql(cls, valor: str) -> str:
        try:
            url = make_url(valor)
        except ArgumentError:
            raise ValueError("no es una dirección de base de datos") from None
        if url.get_backend_name() != "postgresql":
            raise ValueError("solo se admite PostgreSQL")
        return url.set(drivername="postgresql+psycopg").render_as_string(hide_password=False)

    @field_validator("public_url")
    @classmethod
    def _solo_origen(cls, valor: str) -> str:
        partes = urlsplit(valor)
        if partes.scheme not in {"http", "https"} or valor != f"{partes.scheme}://{partes.netloc}":
            raise ValueError("debe ser como https://ejemplo.org, sin barra final ni ruta")
        return valor

    @model_validator(mode="after")
    def _produccion_segura(self) -> Self:
        if self.entorno == "produccion":
            if make_url(self.database_url).password in {None, "", CLAVE_DE_EJEMPLO}:
                raise ValueError("DATABASE_URL necesita una contraseña propia en producción")
            if not self.public_url.startswith("https://"):
                raise ValueError("PUBLIC_URL debe usar https en producción")
        return self


settings = Settings()
