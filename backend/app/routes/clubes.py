from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.sesion import get_db
from app.dependencies import ClubId
from app.models import Club
from app.schemas.club import ClubResponse
from app.services import club_service

router = APIRouter(tags=["Clubes"])


@router.get("/{club_id}", response_model=ClubResponse)
def obtener_club(club_id: ClubId, db: Session = Depends(get_db)) -> Club:
    return club_service.obtener(db, club_id)
