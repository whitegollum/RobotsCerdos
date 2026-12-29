"""Único sitio donde se importan los modelos (DAT-7)."""

from app.database.base import Base
from app.models.club import Club

__all__ = ["Base", "Club"]
