import re

RUTA_MAXIMA = 500
# Una sola barra al principio, y sin barras invertidas, espacios ni caracteres de control,
# que los navegadores interpretan o eliminan por su cuenta
_INTERNA = re.compile(r"/(?!/)[^\\\s\x00-\x1f\x7f]*")
_API = re.compile(r"/api(?:[/?#]|$)", re.IGNORECASE)


def ruta_interna(ruta: str | None) -> str:
    """La ruta si es de esta aplicación; si no, el inicio (SEG-18)."""
    if not ruta or len(ruta) > RUTA_MAXIMA or not _INTERNA.fullmatch(ruta) or _API.match(ruta):
        return "/"
    return ruta
