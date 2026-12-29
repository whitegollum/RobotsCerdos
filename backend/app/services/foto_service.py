"""Fotos de los robots: se comprueban, se rehacen y se guardan (SEG-13). Único archivo que usa Pillow."""

import io
import logging
import os
import re
import secrets
import struct
import tempfile
from pathlib import Path
from threading import Lock

from PIL import Image, ImageCms, ImageOps, UnidentifiedImageError

from app.config import settings
from app.errores import NoEncontrado, ReglaIncumplida

logger = logging.getLogger(__name__)

PESO_MAXIMO = 10 * 1024 * 1024
PIXELES_MAXIMOS = 70_000_000
LADO_MAXIMO = 1024

DEMASIADO_PESO = "La foto pesa más de 10 MB. Elige una más pequeña."
NO_ES_FOTO = "Este archivo no es una foto JPEG, PNG o WebP"

# Con JPEG también se abren las que llevan otra imagen dentro (MPO), habituales en los móviles
_FORMATOS = ("JPEG", "PNG", "WEBP")
_NOMBRE = re.compile(r"[0-9a-f]{32}\.webp")
# Abrir una foto grande ocupa cientos de megas: de una en una
_una_cada_vez = Lock()

# El límite es PIXELES_MAXIMOS: el de Pillow primero avisa y solo rechaza a partir del doble
Image.MAX_IMAGE_PIXELS = None


def preparar(original: bytes) -> bytes:
    """La foto derecha, reducida, en WebP y sin datos ocultos (RF-205)."""
    try:
        with _una_cada_vez, Image.open(io.BytesIO(original), formats=_FORMATOS) as imagen:
            if imagen.width * imagen.height > PIXELES_MAXIMOS:
                raise ReglaIncumplida("La foto tiene demasiada resolución. Elige una más pequeña.")
            return _rehacer(imagen)
    except UnidentifiedImageError:
        raise ReglaIncumplida(NO_ES_FOTO) from None
    except (OSError, SyntaxError, ValueError, EOFError, struct.error) as error:
        # Lo que lanza Pillow con un archivo dañado, según el formato y dónde falle
        logger.info("Foto dañada: %s", type(error).__name__)
        raise ReglaIncumplida("La foto está dañada. Prueba con otra.") from None


def guardar(foto: bytes) -> str:
    """Guarda una foto ya preparada y devuelve su nombre."""
    nombre = f"{secrets.token_hex(16)}.webp"
    ruta = settings.carpeta_fotos / nombre
    completa = False
    try:
        with ruta.open("xb") as archivo:
            archivo.write(foto)
            archivo.flush()
            os.fsync(archivo.fileno())
        completa = True
    finally:
        if not completa:
            eliminar(nombre)
    return nombre


def eliminar(nombre: str) -> None:
    """Si no se puede, se anota: lo peor que queda es un archivo que nadie usa."""
    try:
        (settings.carpeta_fotos / nombre).unlink(missing_ok=True)
    except OSError:
        logger.exception("No se ha podido eliminar la foto %s", nombre)


def ruta_de(nombre: str) -> Path:
    ruta = settings.carpeta_fotos / nombre
    if not _NOMBRE.fullmatch(nombre) or not ruta.is_file():
        raise NoEncontrado("No encontramos esta foto")
    return ruta


def comprobar_carpeta() -> None:
    """Falla si no se puede escribir en ella: mejor al arrancar que al subir la primera foto."""
    settings.carpeta_fotos.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryFile(dir=settings.carpeta_fotos):
        pass


def _rehacer(imagen: Image.Image) -> bytes:
    # Un JPEG se puede abrir ya reducido, con mucha menos memoria. En los demás no hace nada
    imagen.draft("RGB", (LADO_MAXIMO, LADO_MAXIMO))
    nueva = ImageOps.exif_transpose(imagen)
    if nueva.mode not in {"RGB", "RGBA", "CMYK"}:
        nueva = nueva.convert("RGBA" if nueva.has_transparency_data else "RGB")
    nueva.thumbnail((LADO_MAXIMO, LADO_MAXIMO), Image.Resampling.LANCZOS)
    nueva = _a_srgb(nueva)
    # Al guardar, Pillow copiaría de aquí el perfil de color y otros datos
    nueva.info = {}
    salida = io.BytesIO()
    nueva.save(salida, "WEBP", quality=82)
    return salida.getvalue()


def _a_srgb(imagen: Image.Image) -> Image.Image:
    """Sin esto, las fotos de iPhone se verían apagadas al quitarles su perfil de color."""
    modo = "RGBA" if imagen.mode == "RGBA" else "RGB"
    perfil = imagen.info.get("icc_profile")
    if perfil:
        try:
            convertida = ImageCms.profileToProfile(
                imagen,
                ImageCms.ImageCmsProfile(io.BytesIO(perfil)),
                ImageCms.createProfile("sRGB"),
                outputMode=modo,
            )
        except (ImageCms.PyCMSError, OSError):
            logger.info("Perfil de color no válido: se ignora")
        else:
            if convertida:
                return convertida
    return imagen.convert(modo)
