"""Nombres que escribe la gente: cómo se guardan y cuándo son el mismo."""

import unicodedata
from collections.abc import Container

from pydantic_core import PydanticCustomError


def limpiar(texto: str, maximo: int) -> str:
    """El nombre tal como se guarda, o el error de validación que lo explica."""
    # split() también une tabuladores y saltos de línea, que llegan al pegar
    nombre = " ".join(unicodedata.normalize("NFC", texto).split())
    if not any(unicodedata.category(c)[0] in "LNPS" for c in nombre):
        raise PydanticCustomError("string_too_short", "El nombre está vacío")
    if len(nombre) > maximo:
        raise PydanticCustomError("string_too_long", "El nombre es demasiado largo")
    # PostgreSQL no admite el carácter nulo, y los demás de control no se ven
    if any(unicodedata.category(c) in {"Cc", "Cs"} for c in nombre):
        raise PydanticCustomError("caracter_no_valido", "El nombre tiene caracteres que no se pueden usar")
    return nombre


def clave(nombre: str) -> str:
    """Dos nombres son el mismo si coincide su clave: no distingue mayúsculas (RF-202)."""
    return unicodedata.normalize("NFC", nombre.casefold())


def numerar(nombre: str, ocupadas: Container[str], maximo: int) -> str:
    """El mismo nombre si está libre, o «Nombre (2)», «Nombre (3)»…"""
    propuesto = nombre
    numero = 1
    while clave(propuesto) in ocupadas:
        numero += 1
        final = f" ({numero})"
        propuesto = nombre[: maximo - len(final)].rstrip() + final
    return propuesto
