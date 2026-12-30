from typing import Annotated

from fastapi import APIRouter, Depends, Path, Request, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database.sesion import get_db
from app.dependencies import ClubId, requiere_admin
from app.errores import ReglaIncumplida
from app.models import Robot, Sesion
from app.schemas.robot import MarcadorResponse, RobotCreate, RobotResponse, RobotUpdate
from app.services import foto_service, robot_service

RobotId = Annotated[int, Path(ge=1, le=2_147_483_647)]

router = APIRouter(tags=["Robots"])
router_fotos = APIRouter(tags=["Robots"])


@router.get("", response_model=list[RobotResponse])
def listar_robots(club_id: ClubId, db: Session = Depends(get_db)) -> list[Robot]:
    return robot_service.listar(db, club_id)


@router.post(
    "",
    response_model=RobotResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(requiere_admin)],
)
def crear_robot(club_id: ClubId, datos: RobotCreate, db: Session = Depends(get_db)) -> Robot:
    return robot_service.crear(db, club_id, datos)


@router.get("/{robot_id}/marcador", response_model=MarcadorResponse)
def marcador_de_robot(club_id: ClubId, robot_id: RobotId, db: Session = Depends(get_db)) -> MarcadorResponse:
    return robot_service.marcador(db, club_id, robot_id)


@router.patch("/{robot_id}", response_model=RobotResponse, dependencies=[Depends(requiere_admin)])
def renombrar_robot(
    club_id: ClubId, robot_id: RobotId, datos: RobotUpdate, db: Session = Depends(get_db)
) -> Robot:
    return robot_service.renombrar(db, club_id, robot_id, datos)


@router.delete("/{robot_id}", status_code=status.HTTP_204_NO_CONTENT)
def borrar_robot(
    club_id: ClubId,
    robot_id: RobotId,
    sesion: Sesion = Depends(requiere_admin),
    db: Session = Depends(get_db),
) -> None:
    robot_service.borrar(db, club_id, robot_id, sesion.usuario_id)


def _que_exista(club_id: ClubId, robot_id: RobotId, db: Session = Depends(get_db)) -> None:
    robot_service.obtener(db, club_id, robot_id)


async def _foto_recibida(peticion: Request) -> bytes:
    """El cuerpo de la petición, que se deja de leer al pasar del límite."""
    foto = bytearray()
    async for parte in peticion.stream():
        foto += parte
        if len(foto) > foto_service.PESO_MAXIMO:
            raise ReglaIncumplida(foto_service.DEMASIADO_PESO)
    return bytes(foto)


@router.put(
    "/{robot_id}/foto",
    response_model=RobotResponse,
    # En este orden: no se lee el archivo de quien no tiene permiso
    dependencies=[Depends(requiere_admin), Depends(_que_exista)],
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                tipo: {"schema": {"type": "string", "format": "binary"}}
                for tipo in ("image/jpeg", "image/png", "image/webp")
            },
        }
    },
)
def cambiar_foto(
    club_id: ClubId,
    robot_id: RobotId,
    foto: bytes = Depends(_foto_recibida),
    db: Session = Depends(get_db),
) -> Robot:
    return robot_service.cambiar_foto(db, club_id, robot_id, foto)


@router_fotos.get("/uploads/robots/{archivo}", response_class=FileResponse)
def obtener_foto(archivo: str) -> FileResponse:
    # Un archivo no cambia nunca: una foto nueva tiene otro nombre. Las demás cabeceras las pone nginx
    return FileResponse(
        foto_service.ruta_de(archivo),
        media_type="image/webp",
        headers={"Cache-Control": "public, max-age=31536000, immutable"},
    )
