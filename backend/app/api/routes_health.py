"""Endpoint de salud del servicio y verificación de conexión a base de datos."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.schemas.upload import HealthResponse

router = APIRouter(tags=["Health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Verificar estado de la API y base de datos",
)
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    """Ejecuta una consulta mínima contra la BD para confirmar conectividad."""
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Error de conexión a base de datos: {exc}",
        ) from exc

    return HealthResponse(status="ok", database="connected")
