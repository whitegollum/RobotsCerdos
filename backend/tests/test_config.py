import pytest
from pydantic import ValidationError

from app.config import Settings

BUENA = {
    "entorno": "produccion",
    "database_url": "postgresql://robots:una-clave-propia@db/robots",
    "public_url": "https://robots.example.org",
}


def crear(**cambios: str) -> Settings:
    return Settings(_env_file=None, **{**BUENA, **cambios})  # type: ignore[arg-type]


def test_configuracion_de_produccion_valida() -> None:
    s = crear()
    assert s.database_url == "postgresql+psycopg://robots:una-clave-propia@db/robots"
    assert "una-clave-propia" not in repr(s)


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
    s = Settings(_env_file=None, database_url=BUENA["database_url"], public_url=BUENA["public_url"])
    assert s.entorno == "produccion"


def test_el_error_no_ensena_la_contrasena() -> None:
    with pytest.raises(ValidationError) as error:
        crear(database_url="mysql://robots:secretisima@db/robots")
    assert "secretisima" not in str(error.value)
