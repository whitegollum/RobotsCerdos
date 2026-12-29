from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.database.sesion import get_db
from app.dependencies import ClubId, requiere_admin
from app.models import Sesion
from app.schemas.torneo import (
    NombreLibre,
    NombreTorneo,
    TorneoCreate,
    TorneoFinalizar,
    TorneoMarcar,
    TorneoResponse,
    TorneoResumen,
)
from app.services import torneo_service

TorneoId = Annotated[int, Path(ge=1, le=2_147_483_647)]

router = APIRouter(tags=["Torneos"])


@router.get("", response_model=list[TorneoResumen])
def listar_finalizados(
    club_id: ClubId,
    limite: Annotated[int, Query(ge=1, le=100)] = 20,
    antes_de: Annotated[int | None, Query(ge=1, le=2_147_483_647)] = None,
    db: Session = Depends(get_db),
) -> list[TorneoResumen]:
    return torneo_service.finalizados(db, club_id, limite, antes_de)


@router.get("/en-directo", response_model=TorneoResponse | None)
def obtener_en_directo(club_id: ClubId, db: Session = Depends(get_db)) -> TorneoResponse | None:
    return torneo_service.en_directo(db, club_id)


@router.get("/nombre-libre", response_model=NombreLibre, dependencies=[Depends(requiere_admin)])
def proponer_nombre(
    club_id: ClubId, nombre: Annotated[NombreTorneo, Query()] = None, db: Session = Depends(get_db)
) -> NombreLibre:
    return NombreLibre(nombre=torneo_service.nombre_libre(db, club_id, nombre))


@router.get("/{torneo_id}", response_model=TorneoResponse)
def obtener_torneo(club_id: ClubId, torneo_id: TorneoId, db: Session = Depends(get_db)) -> TorneoResponse:
    return torneo_service.detalle(db, club_id, torneo_id)


@router.post("", response_model=TorneoResponse, status_code=status.HTTP_201_CREATED)
def crear_torneo(
    club_id: ClubId,
    datos: TorneoCreate,
    sesion: Sesion = Depends(requiere_admin),
    db: Session = Depends(get_db),
) -> TorneoResponse:
    return torneo_service.crear(db, club_id, datos, sesion.usuario_id)


@router.post("/{torneo_id}/marcar", response_model=TorneoResponse)
def marcar_ganador(
    club_id: ClubId,
    torneo_id: TorneoId,
    datos: TorneoMarcar,
    sesion: Sesion = Depends(requiere_admin),
    db: Session = Depends(get_db),
) -> TorneoResponse:
    return torneo_service.marcar(db, club_id, torneo_id, datos, sesion.usuario_id)


@router.post("/{torneo_id}/finalizar", response_model=TorneoResponse)
def finalizar_torneo(
    club_id: ClubId,
    torneo_id: TorneoId,
    datos: TorneoFinalizar,
    sesion: Sesion = Depends(requiere_admin),
    db: Session = Depends(get_db),
) -> TorneoResponse:
    return torneo_service.finalizar(db, club_id, torneo_id, datos.version, sesion.usuario_id)


@router.delete("/{torneo_id}", status_code=status.HTTP_204_NO_CONTENT)
def borrar_torneo(
    club_id: ClubId,
    torneo_id: TorneoId,
    sesion: Sesion = Depends(requiere_admin),
    db: Session = Depends(get_db),
) -> None:
    torneo_service.borrar(db, club_id, torneo_id, sesion.usuario_id)
