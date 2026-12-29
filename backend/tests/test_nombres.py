import pytest
from pydantic_core import PydanticCustomError

from app.utils.nombres import clave, limpiar, numerar


@pytest.mark.parametrize(
    ("escrito", "guardado"),
    [
        ("Babe01", "Babe01"),
        ("  babe01 ", "babe01"),
        ("Doble   espacio\ty\nsalto", "Doble espacio y salto"),
        ('D\'Artagnan <3 "&" %s; --', 'D\'Artagnan <3 "&" %s; --'),
        ("A\u0301lvaro", "Álvaro"),
        ("🤖", "🤖"),
        ("👨\u200d👩\u200d👧", "👨\u200d👩\u200d👧"),
        ("x" * 60, "x" * 60),
        (f" {'x' * 60} ", "x" * 60),
        # Seis caracteres que se ven como tres
        ("a\u0301" * 60, "á" * 60),
    ],
)
def test_se_guarda_limpio(escrito: str, guardado: str) -> None:
    assert limpiar(escrito, 60) == guardado


@pytest.mark.parametrize(
    ("escrito", "tipo"),
    [
        ("", "string_too_short"),
        (" \t\n ", "string_too_short"),
        ("\u200b\u200d", "string_too_short"),
        ("x" * 61, "string_too_long"),
        ("Babe\x0001", "caracter_no_valido"),
        ("Babe\x1b01", "caracter_no_valido"),
        ("Babe\ud800", "caracter_no_valido"),
    ],
)
def test_se_rechaza(escrito: str, tipo: str) -> None:
    with pytest.raises(PydanticCustomError) as error:
        limpiar(escrito, 60)
    assert error.value.type == tipo


def test_la_clave_no_distingue_mayusculas_y_si_tildes() -> None:
    assert clave("BABE01") == clave("babe01")
    assert clave("ÁLVARO Ñ") == clave("álvaro ñ")
    assert clave("STRASSE") == clave("straße")
    assert clave("Álvaro") != clave("Alvaro")


def test_numerar() -> None:
    ocupadas = {"copa", "copa (2)", "x" * 10}
    assert numerar("Liga", ocupadas, 10) == "Liga"
    assert numerar("COPA", ocupadas, 10) == "COPA (3)"
    assert numerar("X" * 10, ocupadas, 10) == "XXXXXX (2)"
