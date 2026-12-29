from pydantic import BaseModel, ConfigDict


class ClubResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre: str
    logo_url: str | None


class ClubConActividad(ClubResponse):
    en_directo: bool
