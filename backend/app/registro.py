import logging


class SinParametros(logging.Filter):
    """Quita los parámetros del registro de accesos: la vuelta de PiarApp trae un código (CFG-6)."""

    def filter(self, registro: logging.LogRecord) -> bool:
        # Uvicorn: dirección, método, ruta, versión y código de respuesta
        if isinstance(registro.args, tuple) and len(registro.args) == 5:
            direccion, metodo, ruta, *resto = registro.args
            registro.args = (direccion, metodo, str(ruta).partition("?")[0], *resto)
        return True
