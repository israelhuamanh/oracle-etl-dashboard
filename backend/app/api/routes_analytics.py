"""Endpoints de analítica (KPIs agregados y consulta paginada de transacciones)."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.schemas.analytics import KpisResponse, PaginatedTransaccionesResponse
from app.services.analytics_service import get_kpis, get_transacciones

router = APIRouter(tags=["Analytics"])


@router.get(
    "/kpis",
    response_model=KpisResponse,
    summary="Obtener KPIs ejecutivos y desgloses por moneda, estado, área y mes",
)
def read_kpis(
    area: Optional[str] = Query(None, description="Filtrar por área"),
    estado: Optional[str] = Query(None, description="Filtrar por estado"),
    moneda: Optional[str] = Query(None, description="Filtrar por moneda (ej. PEN, USD)"),
    mes: Optional[str] = Query(
        None,
        pattern=r"^\d{4}-\d{2}$",
        description="Filtrar por mes en formato YYYY-MM",
    ),
    db: Session = Depends(get_db),
) -> KpisResponse:
    """Devuelve métricas agregadas directamente desde SQL sin leer archivos planos."""
    return get_kpis(
        db,
        area=area,
        estado=estado,
        moneda=moneda,
        mes=mes,
    )


@router.get(
    "/transacciones",
    response_model=PaginatedTransaccionesResponse,
    summary="Listar transacciones con filtros y paginación",
)
def read_transacciones(
    area: Optional[str] = Query(None, description="Filtrar por área"),
    estado: Optional[str] = Query(None, description="Filtrar por estado"),
    moneda: Optional[str] = Query(None, description="Filtrar por moneda"),
    mes: Optional[str] = Query(
        None,
        pattern=r"^\d{4}-\d{2}$",
        description="Filtrar por mes en formato YYYY-MM",
    ),
    search: Optional[str] = Query(
        None,
        description="Búsqueda parcial en id_transaccion, proveedor o descripcion",
    ),
    page: int = Query(1, ge=1, description="Número de página (1-indexed)"),
    page_size: int = Query(20, ge=1, le=100, description="Registros por página (máx. 100)"),
    db: Session = Depends(get_db),
) -> PaginatedTransaccionesResponse:
    """Devuelve transacciones filtradas y paginadas ordenadas por fecha descendente."""
    return get_transacciones(
        db,
        area=area,
        estado=estado,
        moneda=moneda,
        mes=mes,
        search=search,
        page=page,
        page_size=page_size,
    )
