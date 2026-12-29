import asyncio
import logging
from collections.abc import AsyncIterator, Iterator
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier

import pytest
from fastapi import Response
from httpx import AsyncClient
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.database.sesion import SessionLocal
from app.errores import Conflicto
from app.main import app, arranque
from app.models import Club, Robot
from app.schemas.robot import RobotCreate
from app.services import foto_service, robot_service
from app.utils import reloj
from tests.conftest import EntrarComo, Reloj
from tests.imagenes import abrir, bytes_de, cuadrantes, esquinas
from tests.piarapp_simulado import PiarAppSimulado

ROBOTS = "/api/clubes/1/robots"
VISITANTE, ANA, LUIS, MARTA, PABLO, EVA = None, 12, 13, 14, 15, 16
FOTO = bytes_de(cuadrantes())
OTRA_FOTO = bytes_de(cuadrantes(100, 100))


async def crear(cliente: AsyncClient, nombre: str = "Babe01", club_id: int = 1) -> int:
    r = await cliente.post(f"/api/clubes/{club_id}/robots", json={"nombre": nombre})
    assert r.status_code == 201, r.text
    creado = r.json()["id"]
    assert isinstance(creado, int)
    return creado


async def poner_foto(cliente: AsyncClient, robot_id: int, foto: bytes = FOTO) -> str:
    r = await cliente.put(f"{ROBOTS}/{robot_id}/foto", content=foto)
    assert r.status_code == 200, r.text
    direccion = r.json()["foto_url"]
    assert isinstance(direccion, str)
    return direccion


async def lista(cliente: AsyncClient, club_id: int = 1) -> list[dict[str, object]]:
    r = await cliente.get(f"/api/clubes/{club_id}/robots")
    assert r.status_code == 200
    recibida = r.json()
    assert isinstance(recibida, list)
    return recibida


# ---------- Fichas ----------


async def test_se_crea_y_lo_ve_cualquiera(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    assert await lista(cliente) == []
    entrar_como(ANA)
    r = await cliente.post(ROBOTS, json={"nombre": "  Babe01 "})
    assert r.status_code == 201
    robot = r.json()
    assert robot == {"id": robot["id"], "nombre": "Babe01", "foto_url": None}
    await crear(cliente, "Álvaro")
    entrar_como(VISITANTE)
    assert [x["nombre"] for x in await lista(cliente)] == ["Babe01", "Álvaro"]


async def test_verlos_no_necesita_a_piarapp(
    cliente: AsyncClient, entrar_como: EntrarComo, piarapp: PiarAppSimulado, hora: Reloj
) -> None:
    entrar_como(ANA)
    await crear(cliente)
    entrar_como(VISITANTE)
    piarapp.fallo = lambda: Response(status_code=503)
    hora.avanzar(days=1)
    assert len(await lista(cliente)) == 1


@pytest.mark.parametrize("nombre", ["babe01 ", "BABE01", "Babe01"])
async def test_no_se_repiten_en_el_club(cliente: AsyncClient, entrar_como: EntrarComo, nombre: str) -> None:
    entrar_como(MARTA)
    await crear(cliente)
    otro = await crear(cliente, "Scorpig")
    repetido = (409, f"Ya hay un robot que se llama «{nombre.strip()}»")
    r = await cliente.post(ROBOTS, json={"nombre": nombre})
    assert (r.status_code, r.json()["detail"]) == repetido
    r = await cliente.patch(f"{ROBOTS}/{otro}", json={"nombre": nombre})
    assert (r.status_code, r.json()["detail"]) == repetido
    assert [x["nombre"] for x in await lista(cliente)] == ["Babe01", "Scorpig"]
    # En otro club es otro robot
    await crear(cliente, nombre, club_id=4)


async def test_se_renombra(cliente: AsyncClient, db: Session, entrar_como: EntrarComo, hora: Reloj) -> None:
    entrar_como(ANA)
    robot_id = await crear(cliente)
    hora.avanzar(minutes=5)
    # Cambiar solo las mayúsculas del propio nombre no choca consigo mismo
    for nombre in ("BABE01", 'D\'Artagnan <3 "ñ" 🤖'):
        r = await cliente.patch(f"{ROBOTS}/{robot_id}", json={"nombre": nombre})
        assert (r.status_code, r.json()["nombre"]) == (200, nombre)
    robot = db.get_one(Robot, robot_id)
    assert (robot.fecha_actualizacion - robot.fecha_creacion).total_seconds() == 300
    await crear(cliente)


async def test_se_borra_y_queda_anotado(
    cliente: AsyncClient, entrar_como: EntrarComo, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.INFO)
    entrar_como(ANA)
    robot_id = await crear(cliente)
    r = await cliente.delete(f"{ROBOTS}/{robot_id}")
    assert (r.status_code, r.content) == (204, b"")
    assert await lista(cliente) == []
    assert f"El usuario {ANA} ha borrado el robot {robot_id} del club 1" in caplog.text
    assert "Babe01" not in caplog.text
    assert (await cliente.delete(f"{ROBOTS}/{robot_id}")).status_code == 404


@pytest.mark.parametrize(
    "datos",
    [{}, {"nombre": None}, {"nombre": 7}, {"nombre": " "}, {"nombre": "x" * 61}, {"nombre": "a\x00b"}],
)
async def test_nombres_no_validos(
    cliente: AsyncClient, entrar_como: EntrarComo, datos: dict[str, object]
) -> None:
    entrar_como(ANA)
    robot_id = await crear(cliente)
    assert (await cliente.post(ROBOTS, json=datos)).status_code == 422
    assert (await cliente.patch(f"{ROBOTS}/{robot_id}", json=datos)).status_code == 422


async def test_como_mucho_500(
    cliente: AsyncClient, entrar_como: EntrarComo, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert robot_service.MAXIMO_POR_CLUB == 500
    monkeypatch.setattr(robot_service, "MAXIMO_POR_CLUB", 2)
    entrar_como(MARTA)
    await crear(cliente, "Uno")
    await crear(cliente, "Dos")
    r = await cliente.post(ROBOTS, json={"nombre": "Tres"})
    assert (r.status_code, r.json()["detail"]) == (400, "Un club puede tener 2 robots como mucho")
    await crear(cliente, "Tres", club_id=4)


# ---------- Permisos y aislamiento ----------


async def intentar_todo(cliente: AsyncClient, club_id: int, robot_id: int) -> set[int]:
    uno = f"/api/clubes/{club_id}/robots/{robot_id}"
    return {
        (await cliente.patch(uno, json={"nombre": "Cambiado"})).status_code,
        (await cliente.put(f"{uno}/foto", content=FOTO)).status_code,
        (await cliente.delete(uno)).status_code,
    }


@pytest.mark.parametrize(("quien", "codigo"), [(VISITANTE, 401), (LUIS, 403), (PABLO, 403), (EVA, 403)])
async def test_solo_gestiona_quien_administra_el_club(
    cliente: AsyncClient, entrar_como: EntrarComo, fotos: Path, quien: int | None, codigo: int
) -> None:
    entrar_como(ANA)
    robot_id = await crear(cliente)
    antes = await lista(cliente)
    entrar_como(quien)
    assert (await cliente.post(ROBOTS, json={"nombre": "Otro"})).status_code == codigo
    assert await intentar_todo(cliente, 1, robot_id) == {codigo}
    assert await lista(cliente) == antes
    assert list(fotos.iterdir()) == []


async def test_un_robot_de_otro_club_no_existe_en_el_propio(
    cliente: AsyncClient, entrar_como: EntrarComo
) -> None:
    entrar_como(MARTA)
    ajeno = await crear(cliente, "Ajeno", club_id=4)
    entrar_como(ANA)
    assert await intentar_todo(cliente, 1, ajeno) == {404}
    assert await lista(cliente) == []
    assert [x["nombre"] for x in await lista(cliente, 4)] == ["Ajeno"]


async def test_un_club_que_no_existe(cliente: AsyncClient) -> None:
    assert (await cliente.get("/api/clubes/99/robots")).status_code == 404


# ---------- Fotos ----------


async def test_la_foto_se_ve_sin_entrar(cliente: AsyncClient, entrar_como: EntrarComo, fotos: Path) -> None:
    entrar_como(ANA)
    robot_id = await crear(cliente)
    direccion = await poner_foto(cliente, robot_id)
    entrar_como(VISITANTE)
    assert (await lista(cliente))[0]["foto_url"] == direccion
    r = await cliente.get(direccion)
    assert (r.status_code, r.headers["content-type"]) == (200, "image/webp")
    assert r.headers["cache-control"] == "public, max-age=31536000, immutable"
    assert esquinas(abrir(r.content)) == ["rojo", "verde", "azul", "blanco"]


@pytest.mark.parametrize("archivo", ["0" * 32 + ".webp", "..%2F..%2F.env", "x.webp", ""])
async def test_una_foto_que_no_existe(cliente: AsyncClient, archivo: str) -> None:
    r = await cliente.get(f"/uploads/robots/{archivo}")
    assert r.status_code == 404
    assert "immutable" not in r.headers.get("cache-control", "")


async def test_solo_quedan_los_archivos_en_uso(
    cliente: AsyncClient, entrar_como: EntrarComo, fotos: Path
) -> None:
    entrar_como(ANA)
    uno, dos = await crear(cliente, "Uno"), await crear(cliente, "Dos")
    primera = await poner_foto(cliente, uno)
    de_dos = await poner_foto(cliente, dos)
    segunda = await poner_foto(cliente, uno, OTRA_FOTO)
    assert primera != segunda
    assert {f"/uploads/robots/{f.name}" for f in fotos.iterdir()} == {segunda, de_dos}
    assert (await cliente.get(primera)).status_code == 404
    await cliente.delete(f"{ROBOTS}/{uno}")
    assert [f"/uploads/robots/{f.name}" for f in fotos.iterdir()] == [de_dos]


@pytest.mark.parametrize(
    ("contenido", "motivo"),
    [
        (b"<svg xmlns='http://www.w3.org/2000/svg'/>", foto_service.NO_ES_FOTO),
        (b"", foto_service.NO_ES_FOTO),
        (FOTO[: len(FOTO) // 2], "La foto está dañada. Prueba con otra."),
        (FOTO.ljust(foto_service.PESO_MAXIMO + 1, b"\0"), foto_service.DEMASIADO_PESO),
    ],
    ids=["svg", "vacía", "cortada", "de más de 10 MB"],
)
async def test_si_se_rechaza_sigue_la_anterior(
    cliente: AsyncClient, entrar_como: EntrarComo, fotos: Path, contenido: bytes, motivo: str
) -> None:
    entrar_como(ANA)
    robot_id = await crear(cliente)
    anterior = await poner_foto(cliente, robot_id)
    r = await cliente.put(
        f"{ROBOTS}/{robot_id}/foto", content=contenido, headers={"Content-Type": "image/jpeg"}
    )
    assert (r.status_code, r.json()["detail"]) == (400, motivo)
    assert (await lista(cliente))[0]["foto_url"] == anterior
    assert (await cliente.get(anterior)).status_code == 200
    assert len(list(fotos.iterdir())) == 1


async def test_justo_10_mb_se_admite(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    entrar_como(ANA)
    await poner_foto(cliente, await crear(cliente), FOTO.ljust(foto_service.PESO_MAXIMO, b"\0"))


@pytest.mark.parametrize(
    ("quien", "ruta", "codigo"),
    [(VISITANTE, "1/foto", 401), (LUIS, "1/foto", 403), (ANA, "999999/foto", 404)],
)
async def test_no_se_lee_el_archivo_de_quien_no_puede(
    cliente: AsyncClient, entrar_como: EntrarComo, quien: int | None, ruta: str, codigo: int
) -> None:
    leidos = 0

    async def archivo() -> AsyncIterator[bytes]:
        nonlocal leidos
        for _ in range(3):
            leidos += 1
            yield b"x" * 1024

    entrar_como(quien)
    r = await cliente.put(f"{ROBOTS}/{ruta}", content=archivo())
    assert (r.status_code, leidos) == (codigo, 0)


async def test_si_falla_la_base_no_queda_el_archivo_nuevo(
    db: Session, cliente: AsyncClient, entrar_como: EntrarComo, fotos: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    entrar_como(ANA)
    robot_id = await crear(cliente)
    anterior = await poner_foto(cliente, robot_id)

    def sin_base() -> None:
        raise ConnectionError("Se ha caído la base de datos")

    with monkeypatch.context() as m:
        m.setattr(db, "commit", sin_base)
        with pytest.raises(ConnectionError):
            robot_service.cambiar_foto(db, 1, robot_id, OTRA_FOTO)
    db.rollback()
    assert [f"/uploads/robots/{f.name}" for f in fotos.iterdir()] == [anterior]
    assert (await lista(cliente))[0]["foto_url"] == anterior


def test_no_arranca_si_no_puede_guardar_fotos(fotos: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    ocupada = fotos / "archivo"
    ocupada.write_bytes(b"")
    monkeypatch.setattr(settings, "carpeta_fotos", ocupada)

    async def arrancar() -> None:
        async with arranque(app):
            pass

    with pytest.raises(OSError):
        asyncio.run(arrancar())


# ---------- A la vez, con conexiones reales ----------

CLUB = 1000


@pytest.fixture
def club_real(base_migrada: None) -> Iterator[int]:
    """Lo que hacen dos conexiones a la vez no cabe en la transacción de «db»: se limpia a mano."""
    with SessionLocal() as db:
        db.add(Club(id=CLUB, nombre="De paso", visible=True, fecha_actualizacion=reloj.ahora()))
        db.commit()
    yield CLUB
    with SessionLocal() as db:
        db.execute(delete(Robot).where(Robot.club_id == CLUB))
        db.execute(delete(Club).where(Club.id == CLUB))
        db.commit()


def test_dos_altas_a_la_vez_solo_una_vale(club_real: int) -> None:
    salida = Barrier(2)

    def alta(nombre: str) -> str:
        with SessionLocal() as db:
            salida.wait(5)
            try:
                robot_service.crear(db, club_real, RobotCreate(nombre=nombre))
            except Conflicto:
                return "repetido"
            return "creado"

    for i in range(10):
        with ThreadPoolExecutor(2) as hilos:
            assert sorted(hilos.map(alta, (f"Robot{i}", f"ROBOT{i}"))) == ["creado", "repetido"]
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).where(Robot.club_id == club_real)) == 10


def test_dos_fotos_a_la_vez_dejan_solo_una(club_real: int, fotos: Path) -> None:
    with SessionLocal() as db:
        robot_id = robot_service.crear(db, club_real, RobotCreate(nombre="Babe01")).id
    salida = Barrier(2)

    def cambiar(foto: bytes) -> None:
        with SessionLocal() as db:
            salida.wait(5)
            robot_service.cambiar_foto(db, club_real, robot_id, foto)

    for _ in range(5):
        with ThreadPoolExecutor(2) as hilos:
            list(hilos.map(cambiar, (FOTO, OTRA_FOTO)))
        with SessionLocal() as db:
            assert [f.name for f in fotos.iterdir()] == [db.get_one(Robot, robot_id).foto]
