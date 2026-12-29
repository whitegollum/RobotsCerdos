from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.database.sesion import get_db
from app.schemas.salud import SaludResponse
from app.services import piarapp
from app.services.salud_service import base_de_datos_disponible

router = APIRouter(tags=["Salud"])


@router.get(
    "/health",
    response_model=SaludResponse,
    responses={status.HTTP_503_SERVICE_UNAVAILABLE: {"model": SaludResponse}},
)
def comprobar_salud(respuesta: Response, db: Session = Depends(get_db)) -> SaludResponse:
    disponible = base_de_datos_disponible(db)
    if not disponible:
        respuesta.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return SaludResponse(
        estado="bien" if disponible else "mal",
        base_de_datos=disponible,
        piarapp=piarapp.ultima_llamada_correcta(),
    )
