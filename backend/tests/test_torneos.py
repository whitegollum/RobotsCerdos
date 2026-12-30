import logging
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from fastapi import Response
from httpx import AsyncClient
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.models import Participante
from app.services import robot_service
from tests.conftest import EntrarComo, Reloj
from tests.imagenes import bytes_de, cuadrantes, guardadas
from tests.piarapp_simulado import PiarAppSimulado

VISITANTE, ANA, LUIS, MARTA, PABLO, EVA = None, 12, 13, 14, 15, 16
CLUB = "/api/clubes/1"
TORNEOS = f"{CLUB}/torneos"


def nombres(cuantos: int, prefijo: str = "Robot") -> list[str]:
    return [f"{prefijo} {n}" for n in range(1, cuantos + 1)]


async def crear(cliente: AsyncClient, cuantos: int = 4, **datos: object) -> dict[str, Any]:
    r = await cliente.post(TORNEOS, json={"nuevos": nombres(cuantos), **datos})
    assert r.status_code == 201, r.text
    recibido = r.json()
    assert isinstance(recibido, dict)
    assert len(recibido["participantes"]) >= 3
    return recibido


async def leer(cliente: AsyncClient, torneo_id: int) -> dict[str, Any]:
    r = await cliente.get(f"{TORNEOS}/{torneo_id}")
    assert r.status_code == 200, r.text
    recibido = r.json()
    assert isinstance(recibido, dict)
    return recibido


def combate(torneo: dict[str, Any], ronda: int, posicion: int) -> dict[str, Any]:
    (encontrado,) = [c for c in torneo["combates"] if (c["ronda"], c["posicion"]) == (ronda, posicion)]
    assert isinstance(encontrado, dict)
    return encontrado


def orden(torneo: dict[str, Any], ronda: int, posicion: int, rival: int = 1, **mas: object) -> dict[str, Any]:
    ganador = combate(torneo, ronda, posicion)[f"rival_{rival}_id"]
    return {
        "ronda": ronda,
        "posicion": posicion,
        "ganador_id": ganador,
        "version": torneo["version"],
        **mas,
    }


async def marcar(
    cliente: AsyncClient, torneo: dict[str, Any], ronda: int, posicion: int, rival: int = 1, **mas: object
) -> dict[str, Any]:
    r = await cliente.post(
        f"{TORNEOS}/{torneo['id']}/marcar", json=orden(torneo, ronda, posicion, rival, **mas)
    )
    assert r.status_code == 200, r.text
    recibido = r.json()
    assert isinstance(recibido, dict)
    return recibido


async def jugar(cliente: AsyncClient, torneo: dict[str, Any]) -> dict[str, Any]:
    while torneo["siguiente"]:
        torneo = await marcar(cliente, torneo, torneo["siguiente"]["ronda"], torneo["siguiente"]["posicion"])
    return torneo


async def finalizar(cliente: AsyncClient, torneo: dict[str, Any]) -> dict[str, Any]:
    r = await cliente.post(f"{TORNEOS}/{torneo['id']}/finalizar", json={"version": torneo["version"]})
    assert r.status_code == 200, r.text
    recibido = r.json()
    assert isinstance(recibido, dict)
    return recibido


async def robots(cliente: AsyncClient, club_id: int = 1) -> dict[str, int]:
    r = await cliente.get(f"/api/clubes/{club_id}/robots")
    return {x["nombre"]: x["id"] for x in r.json()}


def llamados(torneo: dict[str, Any]) -> set[str]:
    return {p["nombre"] for p in torneo["participantes"]}


# ---------- Crear ----------


async def test_de_la_lista_y_nuevos(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    """HU-3.1: 7 marcados y 2 escritos dan un cuadro de 9."""
    entrar_como(ANA)
    for nombre in nombres(8, "Fijo"):
        assert (await cliente.post(f"{CLUB}/robots", json={"nombre": nombre})).status_code == 201
    fichas = await robots(cliente)
    ids = [fichas[n] for n in nombres(7, "Fijo")]
    r = await cliente.post(
        TORNEOS, json={"nombre": " Nochebuena ", "robot_ids": ids, "nuevos": nombres(2, "Nuevo")}
    )
    assert r.status_code == 201
    torneo = r.json()
    assert (torneo["nombre"], torneo["estado"], torneo["version"]) == ("Nochebuena", "en_directo", 1)
    assert llamados(torneo) == {*nombres(7, "Fijo"), *nombres(2, "Nuevo")}
    assert set(await robots(cliente)) == {*nombres(8, "Fijo"), *nombres(2, "Nuevo")}
    assert (torneo["disputados"], torneo["total"], len(torneo["combates"])) == (0, 8, 15)
    assert sum(c["es_pase"] for c in torneo["combates"]) == 7
    assert torneo["campeon_id"] is None
    # Lo ve cualquiera, y no dice quién lo gestiona
    entrar_como(VISITANTE)
    assert (await cliente.get(f"{TORNEOS}/en-directo")).json() == torneo
    assert await leer(cliente, torneo["id"]) == torneo
    assert "usuario" not in r.text


async def test_un_robot_repetido_cuenta_una_vez(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    entrar_como(ANA)
    assert (await cliente.post(f"{CLUB}/robots", json={"nombre": "Babe01"})).status_code == 201
    babe = (await robots(cliente))["Babe01"]
    repetidos = ["BABE01", "Ñu", " ñu ", "Uno"]
    r = await cliente.post(TORNEOS, json={"robot_ids": [babe, babe], "nuevos": repetidos})
    assert r.status_code == 201
    assert llamados(r.json()) == {"Babe01", "Ñu", "Uno"}
    assert set(await robots(cliente)) == {"Babe01", "Ñu", "Uno"}
    # Dos de verdad no bastan, por mucho que se repitan
    r = await cliente.post(TORNEOS, json={"nuevos": ["Ñu", "ñu", "Uno"], "finalizar_id": r.json()["id"]})
    assert (r.status_code, r.json()["detail"]) == (
        400,
        "Un torneo necesita entre 3 y 64 robots. Has elegido 2.",
    )


@pytest.mark.parametrize(("cuantos", "codigo"), [(0, 400), (2, 400), (3, 201), (64, 201), (65, 400)])
async def test_entre_3_y_64(cliente: AsyncClient, entrar_como: EntrarComo, cuantos: int, codigo: int) -> None:
    entrar_como(ANA)
    r = await cliente.post(TORNEOS, json={"nuevos": nombres(cuantos)})
    assert r.status_code == codigo
    assert len(await robots(cliente)) == (cuantos if codigo == 201 else 0)
    en_directo = (await cliente.get(f"{TORNEOS}/en-directo")).json()
    assert (en_directo is not None) == (codigo == 201)


@pytest.mark.parametrize(
    "datos",
    [
        {"nuevos": ["Uno", "Dos", "x" * 61]},
        {"nuevos": ["Uno", "Dos", " "]},
        {"nuevos": nombres(3), "nombre": "x" * 81},
        {"nuevos": nombres(3), "nombre": "con\x00nulo"},
        {"nuevos": nombres(501)},
        {"robot_ids": [0, 1, 2]},
        {"robot_ids": "todos"},
    ],
)
async def test_datos_no_validos(
    cliente: AsyncClient, entrar_como: EntrarComo, datos: dict[str, object]
) -> None:
    entrar_como(ANA)
    assert (await cliente.post(TORNEOS, json=datos)).status_code == 422
    assert await robots(cliente) == {}


async def test_un_robot_que_ya_no_esta_o_es_de_otro_club(
    cliente: AsyncClient, entrar_como: EntrarComo
) -> None:
    entrar_como(MARTA)
    r = await cliente.post("/api/clubes/4/robots", json={"nombre": "Ajeno"})
    ajeno = r.json()["id"]
    for malo in (ajeno, 999_999):
        r = await cliente.post(TORNEOS, json={"robot_ids": [malo], "nuevos": nombres(3)})
        assert (r.status_code, r.json()["detail"]) == (
            404,
            "Alguno de los robots elegidos ya no existe. Revisa la lista.",
        )
    assert await robots(cliente) == {}


async def test_no_se_pasa_del_limite_de_fichas(
    cliente: AsyncClient, entrar_como: EntrarComo, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(robot_service, "MAXIMO_POR_CLUB", 5)
    entrar_como(ANA)
    assert (await cliente.post(TORNEOS, json={"nuevos": nombres(6)})).status_code == 400
    await crear(cliente, 5)


async def test_nombres(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    """RF-302: vacío, repetido y numerado."""
    entrar_como(ANA)

    async def libre(nombre: str | None = None) -> str:
        r = await cliente.get(f"{TORNEOS}/nombre-libre", params={"nombre": nombre} if nombre else None)
        assert r.status_code == 200, r.text
        propuesto = r.json()["nombre"]
        assert isinstance(propuesto, str)
        return propuesto

    por_defecto = await libre()
    assert por_defecto == f"Torneo {(await cliente.get(CLUB)).json()['nombre']}"
    uno = await crear(cliente, nombre="  ")
    assert uno["nombre"] == por_defecto
    assert await libre() == f"{por_defecto} (2)"
    dos = await crear(cliente, finalizar_id=uno["id"])
    assert dos["nombre"] == f"{por_defecto} (2)"

    repetido = por_defecto.upper()
    r = await cliente.post(
        TORNEOS, json={"nombre": repetido, "nuevos": nombres(3), "finalizar_id": dos["id"]}
    )
    assert (r.status_code, r.json()["detail"]) == (409, f"Ya hay un torneo que se llama «{repetido}»")
    assert (await cliente.get(f"{TORNEOS}/en-directo")).json()["id"] == dos["id"]
    assert await libre(repetido) == f"{repetido} (3)"
    largo = "x" * 80
    tres = await crear(cliente, nombre=largo, finalizar_id=dos["id"])
    assert tres["nombre"] == largo
    assert await libre(largo) == "x" * 76 + " (2)"


async def test_solo_uno_en_directo(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    """RF-306 y RF-307. Pulsar «Crear» dos veces envía lo mismo dos veces."""
    entrar_como(MARTA)
    datos = {"nombre": "Uno", "nuevos": nombres(3)}
    uno = (await cliente.post(TORNEOS, json=datos)).json()
    r = await cliente.post(TORNEOS, json=datos)
    aviso = "«Uno» está en directo. Confirma que quieres finalizarlo."
    assert (r.status_code, r.json()["detail"]) == (409, aviso)
    datos = {"nombre": "Dos", "nuevos": nombres(4), "finalizar_id": uno["id"]}
    dos = (await cliente.post(TORNEOS, json=datos)).json()
    assert (await leer(cliente, uno["id"]))["estado"] == "finalizado"
    # Confirmar que se finaliza «Uno» no autoriza a finalizar «Dos»
    assert (await cliente.post(TORNEOS, json=datos)).status_code == 409
    assert (await cliente.get(f"{TORNEOS}/en-directo")).json() == dos
    # Otro club tiene el suyo
    r = await cliente.post("/api/clubes/4/torneos", json={"nuevos": nombres(3)})
    assert r.status_code == 201
    assert (await cliente.get(f"{TORNEOS}/en-directo")).json() == dos


async def test_sin_torneo_en_directo(cliente: AsyncClient) -> None:
    r = await cliente.get(f"{TORNEOS}/en-directo")
    assert (r.status_code, r.json()) == (200, None)
    assert (await cliente.get(TORNEOS)).json() == []


# ---------- Marcar y corregir ----------


async def test_se_juega_entero(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    entrar_como(ANA)
    torneo = await crear(cliente, 9)
    acabado = await jugar(cliente, torneo)
    assert (acabado["disputados"], acabado["total"], acabado["version"]) == (8, 8, 9)
    assert acabado["campeon_id"] == combate(acabado, 4, 0)["ganador_id"] is not None
    assert acabado["estado"] == "en_directo"
    assert await leer(cliente, torneo["id"]) == acabado


async def test_la_doble_pulsacion_no_hace_nada_mas(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    entrar_como(ANA)
    torneo = await crear(cliente)
    marcado = await marcar(cliente, torneo, 1, 0)
    # La segunda sale antes de que llegue la respuesta: con la versión antigua
    assert await marcar(cliente, torneo, 1, 0) == marcado
    assert marcado["version"] == 2


async def test_con_un_cuadro_antiguo_se_rechaza(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    entrar_como(ANA)
    torneo = await crear(cliente)
    marcado = await marcar(cliente, torneo, 1, 0)
    ruta = f"{TORNEOS}/{torneo['id']}"
    for r in (
        await cliente.post(f"{ruta}/marcar", json=orden(torneo, 1, 0, rival=2)),
        await cliente.post(f"{ruta}/marcar", json=orden(torneo, 1, 1)),
        await cliente.post(f"{ruta}/finalizar", json={"version": 1}),
    ):
        assert (r.status_code, r.json()["detail"][:20]) == (409, "El cuadro ha cambiad")
    assert await leer(cliente, torneo["id"]) == marcado


async def test_corregir_sin_nada_que_perder(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    entrar_como(ANA)
    torneo = await marcar(cliente, await crear(cliente), 1, 0)
    assert combate(torneo, 1, 0)["se_perderian"] == []
    corregido = await marcar(cliente, torneo, 1, 0, rival=2)
    segundo = combate(torneo, 1, 0)["rival_2_id"]
    assert combate(corregido, 1, 0)["ganador_id"] == combate(corregido, 2, 0)["rival_1_id"] == segundo


async def test_corregir_pide_confirmacion(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    entrar_como(ANA)
    torneo = await jugar(cliente, await crear(cliente, 8))
    enumerados = combate(torneo, 1, 0)["se_perderian"]
    assert enumerados == [{"ronda": 2, "posicion": 0}, {"ronda": 3, "posicion": 0}]
    r = await cliente.post(f"{TORNEOS}/{torneo['id']}/marcar", json=orden(torneo, 1, 0, rival=2))
    assert r.status_code == 409
    assert await leer(cliente, torneo["id"]) == torneo
    corregido = await marcar(cliente, torneo, 1, 0, rival=2, confirmado=True)
    anulados = [
        {"ronda": c["ronda"], "posicion": c["posicion"]}
        for c in corregido["combates"]
        if c["ganador_id"] is None
    ]
    assert anulados == enumerados
    assert corregido["siguiente"] == enumerados[0]
    assert (corregido["disputados"], corregido["campeon_id"]) == (5, None)


async def test_lo_que_no_se_puede_marcar(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    entrar_como(ANA)
    torneo = await crear(cliente, 9)
    ruta = f"{TORNEOS}/{torneo['id']}/marcar"
    pase = next(c for c in torneo["combates"] if c["es_pase"])
    real = next(c for c in torneo["combates"] if c["ronda"] == 1 and not c["es_pase"])
    for sitio, ganador, codigo in (
        (pase, pase["rival_1_id"], 400),
        (real, pase["rival_1_id"], 400),
        (combate(torneo, 4, 0), pase["rival_1_id"], 400),
        ({"ronda": 5, "posicion": 0}, pase["rival_1_id"], 404),
        ({"ronda": 7, "posicion": 0}, pase["rival_1_id"], 422),
    ):
        datos = {"ronda": sitio["ronda"], "posicion": sitio["posicion"], "ganador_id": ganador, "version": 1}
        assert (await cliente.post(ruta, json=datos)).status_code == codigo
    assert await leer(cliente, torneo["id"]) == torneo


# ---------- Finalizar, histórico y borrar ----------


async def test_finalizar(cliente: AsyncClient, entrar_como: EntrarComo, hora: Reloj) -> None:
    entrar_como(ANA)
    torneo = await jugar(cliente, await crear(cliente))
    hora.avanzar(hours=1)
    final = await finalizar(cliente, torneo)
    assert (final["estado"], final["campeon_id"]) == ("finalizado", torneo["campeon_id"])
    assert final["fecha_finalizacion"] > final["fecha_creacion"]
    # Repetirlo, aunque sea con la versión antigua, no cambia nada
    hora.avanzar(hours=1)
    assert await finalizar(cliente, torneo) == final
    r = await cliente.post(
        f"{TORNEOS}/{torneo['id']}/marcar", json=orden(final, 1, 0, rival=2, confirmado=True)
    )
    assert (r.status_code, r.json()["detail"]) == (409, "Este torneo ya ha terminado")
    assert await leer(cliente, torneo["id"]) == final
    assert (await cliente.get(f"{TORNEOS}/en-directo")).json() is None


async def test_historico_por_paginas(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    entrar_como(MARTA)
    assert (await cliente.post("/api/clubes/4/torneos", json={"nuevos": nombres(3)})).status_code == 201
    for n in range(1, 5):
        torneo = await crear(cliente, nombre=f"T{n}")
        if n != 2:
            torneo = await jugar(cliente, torneo)
        if n < 4:
            await finalizar(cliente, torneo)
    entrar_como(VISITANTE)
    todos = (await cliente.get(TORNEOS)).json()
    # Ni el que está en directo ni el del otro club
    assert [(t["nombre"], t["campeon"] is None) for t in todos] == [
        ("T3", False),
        ("T2", True),
        ("T1", False),
    ]
    assert todos[0]["campeon"] in nombres(4)
    pagina = (await cliente.get(TORNEOS, params={"limite": 2})).json()
    resto = (await cliente.get(TORNEOS, params={"limite": 2, "antes_de": pagina[-1]["id"]})).json()
    assert pagina + resto == todos
    for malo in (0, 101):
        assert (await cliente.get(TORNEOS, params={"limite": malo})).status_code == 422


async def test_borrar(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    entrar_como(ANA)
    torneo = await crear(cliente)
    ruta = f"{TORNEOS}/{torneo['id']}"
    r = await cliente.delete(ruta)
    assert (r.status_code, r.json()["detail"]) == (
        400,
        "Este torneo está en directo. Finalízalo antes de borrarlo.",
    )
    await finalizar(cliente, torneo)
    assert (await cliente.delete(ruta)).status_code == 204
    assert (await cliente.get(ruta)).status_code == 404
    assert (await cliente.delete(ruta)).status_code == 404
    assert (await cliente.get(TORNEOS)).json() == []
    assert set(await robots(cliente)) == set(nombres(4))


async def test_queda_anotado(
    cliente: AsyncClient, entrar_como: EntrarComo, caplog: pytest.LogCaptureFixture
) -> None:
    """CFG-8: quién, qué y dónde; nunca los nombres (CFG-6)."""
    caplog.set_level(logging.INFO)
    entrar_como(ANA)
    torneo = await crear(cliente, nombre="Reservado")
    marcado = await marcar(cliente, torneo, 1, 1)
    await marcar(cliente, marcado, 1, 1, rival=2)
    otro = await crear(cliente, finalizar_id=torneo["id"])
    await finalizar(cliente, otro)
    await cliente.delete(f"{TORNEOS}/{otro['id']}")
    apuntes = [r.getMessage() for r in caplog.records if r.name == "app.services.torneo_service"]
    gana = [combate(torneo, 1, 1)[f"rival_{n}_id"] for n in (1, 2)]
    uno, dos = f"el torneo {torneo['id']} del club 1", f"el torneo {otro['id']} del club 1"
    assert apuntes == [
        f"El usuario {ANA} {que}"
        for que in (
            f"ha creado {uno}",
            f"ha marcado el combate 1-1 (gana {gana[0]}) en {uno}",
            f"ha corregido el combate 1-1 (gana {gana[1]}) en {uno}",
            f"ha finalizado {uno}",
            f"ha creado {dos}",
            f"ha finalizado {dos}",
            f"ha borrado {dos}",
        )
    ]
    assert "Reservado" not in caplog.text
    assert "Robot 1" not in caplog.text


# ---------- Permisos ----------

type Peticion = Callable[[str], tuple[str, str, dict[str, object] | None]]

OPERACIONES: dict[str, Peticion] = {
    "crear": lambda club: ("POST", f"{club}/torneos", {"nuevos": nombres(3)}),
    "nombre": lambda club: ("GET", f"{club}/torneos/nombre-libre", None),
    "marcar": lambda club: (
        "POST",
        f"{club}/torneos/ID/marcar",
        {"ronda": 1, "posicion": 0, "ganador_id": 1, "version": 1},
    ),
    "finalizar": lambda club: ("POST", f"{club}/torneos/ID/finalizar", {"version": 1}),
    "borrar": lambda club: ("DELETE", f"{club}/torneos/ID", None),
}


@pytest.mark.parametrize("operacion", OPERACIONES)
@pytest.mark.parametrize(("quien", "codigo"), [(VISITANTE, 401), (LUIS, 403), (PABLO, 403), (EVA, 403)])
async def test_solo_gestiona_quien_administra_el_club(
    cliente: AsyncClient, entrar_como: EntrarComo, operacion: str, quien: int | None, codigo: int
) -> None:
    entrar_como(ANA)
    torneo = await crear(cliente)
    entrar_como(quien)
    metodo, ruta, datos = OPERACIONES[operacion](CLUB)
    r = await cliente.request(metodo, ruta.replace("ID", str(torneo["id"])), json=datos)
    assert r.status_code == codigo
    assert await leer(cliente, torneo["id"]) == torneo


async def test_un_torneo_de_otro_club_no_existe_en_el_propio(
    cliente: AsyncClient, entrar_como: EntrarComo
) -> None:
    entrar_como(ANA)
    torneo = await crear(cliente)
    entrar_como(EVA)  # administra el 4
    assert (await cliente.get(f"/api/clubes/4/torneos/{torneo['id']}")).status_code == 404
    for operacion in ("marcar", "finalizar", "borrar"):
        metodo, ruta, datos = OPERACIONES[operacion]("/api/clubes/4")
        r = await cliente.request(metodo, ruta.replace("ID", str(torneo["id"])), json=datos)
        assert (r.status_code, r.json()["detail"]) == (404, "No encontramos este torneo")
    assert await leer(cliente, torneo["id"]) == torneo


async def test_un_club_que_no_existe(cliente: AsyncClient) -> None:
    for ruta in ("", "/en-directo", "/1"):
        assert (await cliente.get(f"/api/clubes/99/torneos{ruta}")).status_code == 404


async def test_sigue_sin_piarapp(
    cliente: AsyncClient, entrar_como: EntrarComo, piarapp: PiarAppSimulado, hora: Reloj
) -> None:
    """El torneo no se para: quien ya había entrado sigue hasta 4 horas."""
    entrar_como(ANA)
    torneo = await crear(cliente)
    piarapp.fallo = lambda: Response(status_code=503)
    hora.avanzar(hours=3)
    acabado = await finalizar(cliente, await jugar(cliente, torneo))
    assert acabado["campeon_id"]


# ---------- Los robots de un torneo (lo pendiente de 002) ----------

FOTO, OTRA = bytes_de(cuadrantes()), bytes_de(cuadrantes(100, 100))


async def poner_foto(cliente: AsyncClient, robot_id: int, foto: bytes) -> str:
    r = await cliente.put(f"{CLUB}/robots/{robot_id}/foto", content=foto)
    assert r.status_code == 200, r.text
    direccion = r.json()["foto_url"]
    assert isinstance(direccion, str)
    return direccion


def ficha(torneo: dict[str, Any], nombre: str) -> tuple[str, str | None]:
    (encontrado,) = [p for p in torneo["participantes"] if p["nombre"] == nombre]
    return encontrado["nombre"], encontrado["foto_url"]


async def test_el_torneo_en_directo_sigue_a_la_ficha(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    """RF-206"""
    entrar_como(ANA)
    torneo = await crear(cliente)
    uno = (await robots(cliente))["Robot 1"]
    foto = await poner_foto(cliente, uno, FOTO)
    assert (await cliente.patch(f"{CLUB}/robots/{uno}", json={"nombre": "Renombrado"})).status_code == 200
    actual = await leer(cliente, torneo["id"])
    assert ficha(actual, "Renombrado") == ("Renombrado", foto)
    # No es un cambio del cuadro: quien lo está mirando puede seguir marcando
    assert actual["version"] == torneo["version"]


async def test_un_torneo_finalizado_no_cambia(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    """RF-207, RF-317 y CE-202"""
    entrar_como(ANA)
    torneo = await jugar(cliente, await crear(cliente))
    fichas = await robots(cliente)
    foto = await poner_foto(cliente, fichas["Robot 1"], FOTO)
    final = await finalizar(cliente, torneo)
    historico = (await cliente.get(TORNEOS)).json()
    assert ficha(final, "Robot 1") == ("Robot 1", foto)
    assert ficha(final, "Robot 2") == ("Robot 2", None)

    # Con foto y sin ella; después, sin ficha
    for nombre in ("Robot 1", "Robot 2"):
        await poner_foto(cliente, fichas[nombre], OTRA)
        r = await cliente.patch(f"{CLUB}/robots/{fichas[nombre]}", json={"nombre": f"{nombre} cambiado"})
        assert r.status_code == 200
        assert await leer(cliente, torneo["id"]) == final
    for robot_id in fichas.values():
        assert (await cliente.delete(f"{CLUB}/robots/{robot_id}")).status_code == 204
    assert await robots(cliente) == {}
    assert await leer(cliente, torneo["id"]) == final
    assert (await cliente.get(TORNEOS)).json() == historico
    assert (await cliente.get(foto)).status_code == 200


async def test_no_se_borra_un_robot_que_compite(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    """RF-208"""
    entrar_como(ANA)
    torneo = await crear(cliente)
    assert (await cliente.post(f"{CLUB}/robots", json={"nombre": "Suplente"})).status_code == 201
    fichas = await robots(cliente)
    r = await cliente.delete(f"{CLUB}/robots/{fichas['Robot 1']}")
    assert (r.status_code, r.json()["detail"]) == (
        400,
        "«Robot 1» compite en el torneo en directo. Podrás borrarlo cuando termine.",
    )
    assert await robots(cliente) == fichas
    assert (await cliente.delete(f"{CLUB}/robots/{fichas['Suplente']}")).status_code == 204
    await finalizar(cliente, torneo)
    assert (await cliente.delete(f"{CLUB}/robots/{fichas['Robot 1']}")).status_code == 204


async def test_las_fotos_se_eliminan_cuando_no_las_usa_nadie(
    cliente: AsyncClient, entrar_como: EntrarComo, fotos: Path
) -> None:
    """RF-210"""

    def archivos() -> set[str]:
        return {f"/uploads/robots/{f}" for f in guardadas(fotos)}

    entrar_como(ANA)
    uno = await crear(cliente, 3)
    robot = (await robots(cliente))["Robot 1"]
    antes = await poner_foto(cliente, robot, FOTO)
    # En directo manda la ficha: la foto sustituida no la usa nadie
    foto = await poner_foto(cliente, robot, FOTO)
    assert archivos() == {foto} != {antes}
    dos = await crear(cliente, 3, finalizar_id=uno["id"])
    await finalizar(cliente, dos)
    # La usan los dos torneos, y ya no la ficha
    nueva = await poner_foto(cliente, robot, OTRA)
    assert archivos() == {foto, nueva}
    assert (await cliente.delete(f"{CLUB}/robots/{robot}")).status_code == 204
    assert archivos() == {foto}
    assert (await cliente.delete(f"{TORNEOS}/{uno['id']}")).status_code == 204
    assert archivos() == {foto}
    assert (await cliente.delete(f"{TORNEOS}/{dos['id']}")).status_code == 204
    assert archivos() == set()


async def test_borrar_un_torneo_no_quita_la_foto_a_la_ficha(
    cliente: AsyncClient, entrar_como: EntrarComo
) -> None:
    entrar_como(ANA)
    torneo = await crear(cliente, 3)
    foto = await poner_foto(cliente, (await robots(cliente))["Robot 1"], FOTO)
    await finalizar(cliente, torneo)
    assert (await cliente.delete(f"{TORNEOS}/{torneo['id']}")).status_code == 204
    assert (await cliente.get(foto)).status_code == 200


async def test_lo_publico_no_dice_quien_gestiona(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    """RF-408: justo estos campos. Uno nuevo hay que decidir si puede ser público."""
    entrar_como(ANA)
    torneo = await crear(cliente, 3)
    entrar_como(VISITANTE)
    recibido = (await cliente.get(f"{TORNEOS}/en-directo")).json()
    assert recibido == torneo
    assert set(recibido) == {
        "id",
        "nombre",
        "estado",
        "version",
        "fecha_creacion",
        "fecha_finalizacion",
        "participantes",
        "combates",
        "siguiente",
        "campeon_id",
        "disputados",
        "total",
    }
    assert set(recibido["participantes"][0]) == {"id", "nombre", "foto_url", "foto_mini_url", "dibujo"}
    entrar_como(ANA)
    await finalizar(cliente, torneo)
    entrar_como(VISITANTE)
    (resumen,) = (await cliente.get(TORNEOS)).json()
    assert set(resumen) == {"id", "nombre", "fecha_creacion", "fecha_finalizacion", "campeon"}


# ---------- Dibujo y marcador (006) ----------


async def test_el_dibujo_no_cambia(cliente: AsyncClient, entrar_como: EntrarComo, db: Session) -> None:
    """RF-611: ni al renombrar, ni al finalizar, ni al borrar la ficha."""
    entrar_como(ANA)
    torneo = await crear(cliente)
    fichas = await robots(cliente)
    antes = {p["id"]: p["dibujo"] for p in torneo["participantes"]}
    assert {p["nombre"]: p["dibujo"] for p in torneo["participantes"]} == fichas
    robot = fichas["Robot 1"]
    assert (await cliente.patch(f"{CLUB}/robots/{robot}", json={"nombre": "Otro"})).status_code == 200
    await finalizar(cliente, await leer(cliente, torneo["id"]))
    assert (await cliente.delete(f"{CLUB}/robots/{robot}")).status_code == 204
    despues = await leer(cliente, torneo["id"])
    assert {p["id"]: p["dibujo"] for p in despues["participantes"]} == antes

    # Los que perdieron su ficha antes de guardarse el dibujo tienen el suyo, fijo
    db.execute(update(Participante).where(Participante.torneo_id == torneo["id"]).values(dibujo=None))
    assert all(p["dibujo"] == p["id"] for p in (await leer(cliente, torneo["id"]))["participantes"])


async def marcador(cliente: AsyncClient, robot_id: int) -> tuple[int, int, int]:
    r = await cliente.get(f"{CLUB}/robots/{robot_id}/marcador")
    assert r.status_code == 200, r.text
    assert set(r.json()) == {"victorias", "derrotas", "titulos"}
    return r.json()["victorias"], r.json()["derrotas"], r.json()["titulos"]


async def test_marcador(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    """RF-612, con 3 robots: uno pasa de ronda, y eso no suma."""
    entrar_como(ANA)
    torneo = await crear(cliente, 3)
    de = {p["id"]: p["dibujo"] for p in torneo["participantes"]}
    assert [await marcador(cliente, r) for r in de.values()] == [(0, 0, 0)] * 3
    pase = next(c for c in torneo["combates"] if c["es_pase"])["rival_1_id"]
    sitio = torneo["siguiente"]
    primero = combate(torneo, sitio["ronda"], sitio["posicion"])
    gana, pierde = primero["rival_1_id"], primero["rival_2_id"]
    torneo = await marcar(cliente, torneo, sitio["ronda"], sitio["posicion"])
    final = combate(torneo, 2, 0)
    torneo = await marcar(cliente, torneo, 2, 0, 1 if final["rival_1_id"] == gana else 2)

    entrar_como(VISITANTE)
    assert await marcador(cliente, de[gana]) == (2, 0, 1)
    assert await marcador(cliente, de[pierde]) == (0, 1, 0)
    assert await marcador(cliente, de[pase]) == (0, 1, 0)

    # Una corrección cambia las cifras: la final queda otra vez pendiente
    entrar_como(ANA)
    await marcar(cliente, torneo, sitio["ronda"], sitio["posicion"], 2, confirmado=True)
    assert await marcador(cliente, de[gana]) == (0, 1, 0)
    assert await marcador(cliente, de[pierde]) == (1, 0, 0)
    assert await marcador(cliente, de[pase]) == (0, 0, 0)


async def test_el_marcador_suma_torneos_y_olvida_los_borrados(
    cliente: AsyncClient, entrar_como: EntrarComo
) -> None:
    entrar_como(ANA)
    primero = await finalizar(cliente, await jugar(cliente, await crear(cliente)))
    ids = list((await robots(cliente)).values())
    await jugar(cliente, await crear(cliente))
    cifras = [await marcador(cliente, r) for r in ids]
    assert [sum(x) for x in zip(*cifras, strict=True)] == [6, 6, 2]
    r = await cliente.delete(f"{TORNEOS}/{primero['id']}")
    assert r.status_code == 204
    cifras = [await marcador(cliente, r) for r in ids]
    assert [sum(x) for x in zip(*cifras, strict=True)] == [3, 3, 1]


async def test_marcador_de_lo_que_no_es_del_club(cliente: AsyncClient, entrar_como: EntrarComo) -> None:
    entrar_como(ANA)
    await crear(cliente)
    ajeno = (await robots(cliente))["Robot 1"]
    for ruta in (
        "/api/clubes/2/robots/" + str(ajeno),
        f"{CLUB}/robots/999999",
        f"/api/clubes/99/robots/{ajeno}",
    ):
        assert (await cliente.get(f"{ruta}/marcador")).status_code == 404
