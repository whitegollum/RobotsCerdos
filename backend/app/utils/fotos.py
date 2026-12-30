"""Nombres de los archivos de fotos."""


def mini(foto: str) -> str:
    """El nombre de la versión pequeña de una foto."""
    return f"{foto.removesuffix('.webp')}-mini.webp"
