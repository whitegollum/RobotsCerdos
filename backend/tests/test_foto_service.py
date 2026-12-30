import io
from pathlib import Path

import pytest
from PIL import Image, ImageCms

from app.config import settings
from app.errores import NoEncontrado, ReglaIncumplida
from app.services import foto_service
from app.utils.fotos import mini as mini_de
from tests.imagenes import abrir, bytes_de, cuadrantes, esquinas

DERECHA = ["rojo", "verde", "azul", "blanco"]
GIRO = Image.Transpose
ORIENTACION, GPS, FABRICANTE = 0x0112, 0x8825, 0x010F


@pytest.mark.parametrize("formato", ["JPEG", "PNG", "WEBP", "MPO"])
def test_formatos_admitidos(formato: str) -> None:
    opciones = {"save_all": True, "append_images": [cuadrantes()]} if formato == "MPO" else {}
    original = bytes_de(cuadrantes(), formato, **opciones)
    assert abrir(original).format == formato
    foto = abrir(foto_service.preparar(original))
    assert (foto.format, foto.size, esquinas(foto)) == ("WEBP", (80, 40), DERECHA)


@pytest.mark.parametrize(
    ("orientacion", "como_la_guarda_el_movil"),
    [
        (1, None),
        (2, GIRO.FLIP_LEFT_RIGHT),
        (3, GIRO.ROTATE_180),
        (4, GIRO.FLIP_TOP_BOTTOM),
        (5, GIRO.TRANSPOSE),
        (6, GIRO.ROTATE_90),
        (7, GIRO.TRANSVERSE),
        (8, GIRO.ROTATE_270),
    ],
)
def test_sale_derecha(orientacion: int, como_la_guarda_el_movil: Image.Transpose | None) -> None:
    guardada = cuadrantes()
    if como_la_guarda_el_movil is not None:
        guardada = guardada.transpose(como_la_guarda_el_movil)
    exif = Image.Exif()
    exif[ORIENTACION] = orientacion
    foto = abrir(foto_service.preparar(bytes_de(guardada, exif=exif)))
    assert (foto.size, esquinas(foto)) == ((80, 40), DERECHA)


@pytest.mark.parametrize("formato", ["JPEG", "PNG", "WEBP"])
def test_no_quedan_datos_ocultos(formato: str) -> None:
    exif = Image.Exif()
    exif[FABRICANTE] = "MarcaDelMovil"
    exif.get_ifd(GPS)[1] = "N"
    exif.get_ifd(GPS)[2] = (40.0, 25.0, 0.0)
    perfil = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
    opciones = {} if formato == "PNG" else {"xmp": b"<x>MarcaDelMovil</x>"}
    original = bytes_de(cuadrantes(), formato, exif=exif, icc_profile=perfil, **opciones)
    assert b"MarcaDelMovil" in original
    assert abrir(original).getexif().get_ifd(GPS)

    foto = foto_service.preparar(original)
    assert b"MarcaDelMovil" not in foto
    assert not abrir(foto).getexif()
    assert {"exif", "icc_profile", "xmp"}.isdisjoint(abrir(foto).info)


@pytest.mark.parametrize(
    ("medidas", "resultado"),
    [((3000, 2000), (1024, 683)), ((1000, 4000), (256, 1024)), ((200, 100), (200, 100))],
)
@pytest.mark.parametrize("formato", ["JPEG", "PNG"])
def test_se_reduce_sin_ampliar(formato: str, medidas: tuple[int, int], resultado: tuple[int, int]) -> None:
    foto = abrir(foto_service.preparar(bytes_de(cuadrantes(*medidas), formato)))
    assert (foto.size, esquinas(foto)) == (resultado, DERECHA)


@pytest.mark.parametrize("modo", ["L", "P", "CMYK"])
def test_otros_modos_de_color(modo: str) -> None:
    original = bytes_de(cuadrantes().convert(modo), "JPEG" if modo == "CMYK" else "PNG")
    assert abrir(original).mode == modo
    foto = abrir(foto_service.preparar(original))
    assert foto.mode == "RGB"
    assert modo == "L" or esquinas(foto) == DERECHA


def test_conserva_la_transparencia() -> None:
    original = cuadrantes().convert("RGBA")
    original.putalpha(0)
    foto = abrir(foto_service.preparar(bytes_de(original, "PNG")))
    assert (foto.mode, foto.getchannel("A").getextrema()) == ("RGBA", (0, 0))


def test_los_colores_pasan_a_srgb() -> None:
    # Un perfil que intercambia los colores deja claro si se ha aplicado
    perfil = bytearray(ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes())
    r, g = perfil.index(b"rXYZ"), perfil.index(b"gXYZ")
    perfil[r : r + 4], perfil[g : g + 4] = b"gXYZ", b"rXYZ"
    original = bytes_de(cuadrantes(), icc_profile=bytes(perfil))
    foto = abrir(foto_service.preparar(original))
    assert esquinas(foto)[:2] == ["verde", "rojo"]


def test_un_perfil_de_color_roto_no_impide_subirla() -> None:
    foto = foto_service.preparar(bytes_de(cuadrantes(), icc_profile=b"no es un perfil"))
    assert esquinas(abrir(foto)) == DERECHA
    # Ni se guarda con la foto
    assert b"no es un perfil" not in foto


def test_de_una_animacion_queda_la_primera_imagen() -> None:
    original = bytes_de(cuadrantes(), "WEBP", save_all=True, append_images=[Image.new("RGB", (80, 40))])
    foto = abrir(foto_service.preparar(original))
    assert (getattr(foto, "n_frames", 1), esquinas(foto)) == (1, DERECHA)


BUENA = bytes_de(cuadrantes(400, 200))


@pytest.mark.parametrize(
    ("original", "motivo"),
    [
        (b"", "no es una foto"),
        (b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>", "no es una foto"),
        (b"<!doctype html><script>alert(1)</script>", "no es una foto"),
        (bytes_de(cuadrantes(), "GIF"), "no es una foto"),
        (bytes_de(cuadrantes(), "BMP"), "no es una foto"),
        (BUENA[: len(BUENA) // 2], "dañada"),
        (bytes_de(cuadrantes(400, 200), "PNG")[:200], "dañada"),
        (bytes_de(cuadrantes(400, 200), "WEBP")[:200], "no es una foto|dañada"),
    ],
    ids=["vacía", "svg", "html", "gif", "bmp", "jpeg cortada", "png cortada", "webp cortada"],
)
def test_se_rechaza(original: bytes, motivo: str) -> None:
    with pytest.raises(ReglaIncumplida, match=motivo):
        foto_service.preparar(original)


def test_se_rechaza_la_que_agotaria_la_memoria() -> None:
    # Ocupa poco porque es de un solo color, pero abierta serían 71 millones de píxeles
    enorme = bytes_de(Image.new("1", (71_000, 1_000)), "PNG")
    assert len(enorme) < 100_000
    with pytest.raises(ReglaIncumplida, match="resolución"):
        foto_service.preparar(enorme)


def test_una_foto_de_50_megapixeles_cabe() -> None:
    foto = abrir(foto_service.preparar(bytes_de(cuadrantes(8160, 6144))))
    assert (foto.size, esquinas(foto)) == ((1024, 771), DERECHA)


def test_si_no_se_puede_guardar_no_queda_a_medias(fotos: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    def disco_lleno(_: int) -> None:
        raise OSError("No queda espacio")

    monkeypatch.setattr("app.services.foto_service.os.fsync", disco_lleno)
    with pytest.raises(OSError, match="espacio"):
        foto_service.guardar(BUENA)
    assert list(fotos.iterdir()) == []


@pytest.mark.parametrize("nombre", ["../../.env", "a.webp", f"{'a' * 32}.webp", f"{'A' * 32}.webp", ""])
def test_solo_se_encuentran_las_fotos(fotos: Path, nombre: str) -> None:
    (fotos / "a.webp").write_bytes(b"x")
    with pytest.raises(NoEncontrado):
        foto_service.ruta_de(nombre)


def test_la_carpeta_se_crea_y_se_comprueba(fotos: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "carpeta_fotos", fotos / "nueva" / "robots")
    foto_service.comprobar_carpeta()
    assert list((fotos / "nueva" / "robots").iterdir()) == []

    ocupada = fotos / "archivo"
    ocupada.write_bytes(b"")
    monkeypatch.setattr(settings, "carpeta_fotos", ocupada)
    with pytest.raises(OSError):
        foto_service.comprobar_carpeta()


def test_la_version_pequena_es_la_misma_foto(fotos: Path) -> None:
    nombre = foto_service.guardar(foto_service.preparar(bytes_de(cuadrantes(3000, 1500))))
    mini = abrir((fotos / mini_de(nombre)).read_bytes())
    assert (mini.size, mini.format, esquinas(mini)) == ((384, 192), "WEBP", DERECHA)
    pequena = foto_service.guardar(foto_service.preparar(bytes_de(cuadrantes(80, 40))))
    assert abrir((fotos / mini_de(pequena)).read_bytes()).size == (80, 40)


def test_la_version_pequena_conserva_la_transparencia(fotos: Path) -> None:
    foto = bytes_de(Image.new("RGBA", (600, 600), (0, 0, 0, 0)), "PNG")
    nombre = foto_service.guardar(foto_service.preparar(foto))
    assert abrir((fotos / mini_de(nombre)).read_bytes()).getchannel("A").getextrema() == (0, 0)


def test_al_arrancar_se_crean_las_pequenas_que_falten(fotos: Path) -> None:
    sin_mini, con_mini = (foto_service.guardar(foto_service.preparar(BUENA)) for _ in range(2))
    (fotos / mini_de(sin_mini)).unlink()
    (fotos / mini_de(con_mini)).write_bytes(b"no se toca")
    # Ni una foto dañada ni un archivo ajeno lo impiden
    (fotos / f"{'0' * 32}.webp").write_bytes(b"rota")
    (fotos / "ajeno.webp").write_bytes(BUENA)
    foto_service.completar_minis()
    assert esquinas(abrir((fotos / mini_de(sin_mini)).read_bytes())) == DERECHA
    assert (fotos / mini_de(con_mini)).read_bytes() == b"no se toca"
    assert len(list(fotos.iterdir())) == 6


def test_las_fotos_de_prueba_son_lo_que_dicen() -> None:
    assert esquinas(cuadrantes()) == DERECHA
    assert Image.open(io.BytesIO(BUENA)).format == "JPEG"
