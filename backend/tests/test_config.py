from pathlib import Path

import pytest
from pydantic import ValidationError

from app.config import RAIZ, Settings

BUENA = {
    "entorno": "produccion",
    "database_url": "postgresql://robots:una-clave-propia@db/robots",
    "public_url": "https://robots.example.org",
    "piarapp_url": "https://app2.example.org",
    "piarapp_client_secret": "s" * 32,
}


def crear(**cambios: str) -> Settings:
    return Settings(_env_file=None, **{**BUENA, **cambios})  # type: ignore[arg-type]


def test_configuracion_de_produccion_valida() -> None:
    s = crear()
    assert s.database_url == "postgresql+psycopg://robots:una-clave-propia@db/robots"
    assert "una-clave-propia" not in repr(s)
    assert "s" * 32 not in repr(s)


@pytest.mark.parametrize(
    ("cambios", "motivo"),
    [
        ({"database_url": "sqlite:///robots.db"}, "solo se admite PostgreSQL"),
        ({"database_url": "nada"}, "no es una dirección"),
        ({"database_url": "postgresql://robots:cambiame@db/robots"}, "contraseña propia"),
        ({"database_url": "postgresql://robots@db/robots"}, "contraseña propia"),
        ({"public_url": "http://robots.example.org"}, "https"),
        ({"public_url": "https://robots.example.org/"}, "sin barra final"),
        ({"public_url": "robots.example.org"}, "debe ser como"),
        ({"entorno": "otro"}, "produccion"),
        ({"piarapp_url": "http://app2.example.org"}, "PIARAPP_URL debe usar https"),
        ({"piarapp_api_url": "http://app2.example.org"}, "PIARAPP_API_URL debe usar https"),
        ({"piarapp_client_secret": ""}, "PIARAPP_CLIENT_SECRET"),
        ({"piarapp_client_secret": "cambiame"}, "PIARAPP_CLIENT_SECRET"),
    ],
)
def test_no_arranca_con_configuracion_insegura(cambios: dict[str, str], motivo: str) -> None:
    with pytest.raises(ValidationError, match=motivo):
        crear(**cambios)


def test_en_local_se_admite_la_clave_de_ejemplo_y_http() -> None:
    s = crear(
        entorno="local",
        database_url="postgresql://robots:cambiame@localhost/robots",
        public_url="http://localhost:5190",
    )
    assert s.entorno == "local"


def test_sin_indicar_entorno_se_aplican_las_reglas_de_produccion(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ENTORNO")
    sin_entorno = {k: v for k, v in BUENA.items() if k != "entorno"}
    assert Settings(_env_file=None, **sin_entorno).entorno == "produccion"  # type: ignore[arg-type]


def test_el_error_no_ensena_la_contrasena() -> None:
    with pytest.raises(ValidationError) as error:
        crear(database_url="mysql://robots:secretisima@db/robots")
    assert "secretisima" not in str(error.value)


def test_direccion_de_piarapp_entre_servidores(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("PIARAPP_API_URL")
    assert crear().piarapp_api_url == "https://app2.example.org"
    # Un nombre interno de Docker no sale a Internet
    assert crear(piarapp_api_url="http://piar_backend:8000").piarapp_api_url == "http://piar_backend:8000"


def test_la_carpeta_de_fotos_relativa_parte_del_repositorio(tmp_path: Path) -> None:
    assert crear().carpeta_fotos == RAIZ / "uploads"
    assert crear(carpeta_fotos="otra").carpeta_fotos == RAIZ / "otra"
    assert crear(carpeta_fotos=str(tmp_path)).carpeta_fotos == tmp_path
