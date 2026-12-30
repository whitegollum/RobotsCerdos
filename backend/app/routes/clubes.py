from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.sesion import get_db
from app.dependencies import ClubId
from app.models import Club
from app.schemas.club import ClubConActividad, ClubResponse
from app.services import club_service

router = APIRouter(tags=["Clubes"])


@router.get("", response_model=list[ClubConActividad])
def listar_clubes(
    limite: Annotated[int, Query(ge=1, le=100)] = 100, db: Session = Depends(get_db)
) -> list[ClubConActividad]:
    return club_service.con_actividad(db, limite)


@router.get("/{club_id}", response_model=ClubResponse)
def obtener_club(club_id: ClubId, db: Session = Depends(get_db)) -> Club:
    return club_service.obtener(db, club_id)
