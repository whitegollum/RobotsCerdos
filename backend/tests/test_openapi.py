from scripts.exportar_openapi import ARCHIVO, contenido


def test_openapi_json_esta_al_dia() -> None:
    """Si falla: python -m scripts.exportar_openapi y, en frontend/, npm run tipos."""
    assert ARCHIVO.read_text(encoding="utf-8") == contenido()
