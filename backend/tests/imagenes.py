"""Fotos de prueba, hechas al momento."""

import io
from pathlib import Path

from PIL import Image

ROJO, VERDE, AZUL, BLANCO = (220, 30, 30), (30, 180, 30), (30, 30, 220), (250, 250, 250)


def cuadrantes(ancho: int = 80, alto: int = 40) -> Image.Image:
    """Cada esquina de un color, para saber si está derecha."""
    imagen = Image.new("RGB", (ancho, alto), BLANCO)
    imagen.paste(ROJO, (0, 0, ancho // 2, alto // 2))
    imagen.paste(VERDE, (ancho // 2, 0, ancho, alto // 2))
    imagen.paste(AZUL, (0, alto // 2, ancho // 2, alto))
    return imagen


def bytes_de(imagen: Image.Image, formato: str = "JPEG", **opciones: object) -> bytes:
    salida = io.BytesIO()
    imagen.save(salida, formato, **opciones)
    return salida.getvalue()


def guardadas(carpeta: Path) -> set[str]:
    """Las fotos de la carpeta, tras comprobar que cada una tiene su versión pequeña y no sobra nada."""
    archivos = {f.name for f in carpeta.iterdir()}
    originales = {a for a in archivos if "-mini" not in a}
    assert archivos == originales | {a.replace(".webp", "-mini.webp") for a in originales}
    return originales


def abrir(contenido: bytes) -> Image.Image:
    imagen = Image.open(io.BytesIO(contenido))
    imagen.load()
    return imagen


def esquinas(imagen: Image.Image) -> list[str]:
    """El color de cada esquina: arriba izquierda, arriba derecha, abajo izquierda y abajo derecha."""
    rgb = imagen.convert("RGB")
    x, y = rgb.width // 4, rgb.height // 4
    nombres = {ROJO: "rojo", VERDE: "verde", AZUL: "azul", BLANCO: "blanco"}
    leidos = []
    for punto in ((x, y), (3 * x, y), (x, 3 * y), (3 * x, 3 * y)):
        color = rgb.getpixel(punto)
        assert isinstance(color, tuple)
        leidos.append(
            nombres[min(nombres, key=lambda n: sum(abs(a - b) for a, b in zip(n, color, strict=True)))]
        )
    return leidos
