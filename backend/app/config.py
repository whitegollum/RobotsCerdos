"""Única lectura del entorno (CFG-1)."""

from pathlib import Path
from typing import Literal, Self
from urllib.parse import urlsplit

from pydantic import Field, ValidationInfo, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import make_url
from sqlalchemy.exc import ArgumentError

CLAVE_DE_EJEMPLO = "cambiame"
LARGO_MINIMO_DEL_SECRETO = 32
# La del repositorio, se arranque desde donde se arranque
RAIZ = Path(__file__).parents[2]
# En Docker no existe y no se usa
ARCHIVO_ENV = RAIZ / ".env"


class Settings(BaseSettings):
    # hide_input_in_errors: si algo no es válido, el error no debe enseñar la contraseña
    model_config = SettingsConfigDict(env_file=ARCHIVO_ENV, extra="ignore", hide_input_in_errors=True)

    # Si nadie lo indica se aplican las reglas más estrictas
    entorno: Literal["local", "pruebas", "produccion"] = "produccion"
    database_url: str = Field(repr=False)
    public_url: str

    # Una ruta relativa parte de la raíz del repositorio
    carpeta_fotos: Path = Path("uploads")

    # Dirección pública de PiarApp, para redirigir y enlazar
    piarapp_url: str
    # Dirección para las llamadas entre servidores. Vacía, la pública
    piarapp_api_url: str = ""
    piarapp_client_secret: str = Field(repr=False)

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

    @field_validator("carpeta_fotos")
    @classmethod
    def _desde_la_raiz(cls, valor: Path) -> Path:
        return RAIZ / valor

    @field_validator("public_url", "piarapp_url", "piarapp_api_url")
    @classmethod
    def _solo_origen(cls, valor: str, info: ValidationInfo) -> str:
        if not valor and info.field_name == "piarapp_api_url":
            return valor
        partes = urlsplit(valor)
        if partes.scheme not in {"http", "https"} or valor != f"{partes.scheme}://{partes.netloc}":
            raise ValueError("debe ser como https://ejemplo.org, sin barra final ni ruta")
        return valor

    @model_validator(mode="after")
    def _api_de_piarapp_por_defecto(self) -> Self:
        self.piarapp_api_url = self.piarapp_api_url or self.piarapp_url
        return self

    @model_validator(mode="after")
    def _produccion_segura(self) -> Self:
        if self.entorno == "produccion":
            if make_url(self.database_url).password in {None, "", CLAVE_DE_EJEMPLO}:
                raise ValueError("DATABASE_URL necesita una contraseña propia en producción")
            if not self.public_url.startswith("https://"):
                raise ValueError("PUBLIC_URL debe usar https en producción")
            if not self.piarapp_url.startswith("https://"):
                raise ValueError("PIARAPP_URL debe usar https en producción")
            # Sin puntos es un nombre interno de Docker: la llamada no sale a Internet
            interna = "." not in (urlsplit(self.piarapp_api_url).hostname or ".")
            if not self.piarapp_api_url.startswith("https://") and not interna:
                raise ValueError("PIARAPP_API_URL debe usar https o un nombre interno de Docker")
            if len(self.piarapp_client_secret) < LARGO_MINIMO_DEL_SECRETO:
                raise ValueError("PIARAPP_CLIENT_SECRET necesita al menos 32 caracteres en producción")
        return self


settings = Settings()
