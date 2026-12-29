from datetime import UTC, datetime


def ahora() -> datetime:
    """Único reloj de la aplicación (DAT-9). Las pruebas lo sustituyen: llamar siempre a reloj.ahora()."""
    return datetime.now(UTC)
