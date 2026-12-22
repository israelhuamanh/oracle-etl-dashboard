"""Schemas Pydantic v2 para analítica (KPIs y listado paginado de transacciones)."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class CurrencyTotalItem(BaseModel):
    """Totales agregados por moneda (sin mezclar PEN y USD)."""

    moneda: str
    cantidad: int
    monto_neto: float
    igv: float
    monto_total: float


class EstadoCountItem(BaseModel):
    """Conteo de transacciones por estado."""

    estado: str
    cantidad: int


class AreaSummaryItem(BaseModel):
    """Resumen de cantidad y monto total agrupado por área y moneda."""

    area: str
    moneda: str
    cantidad: int
    monto_total: float


class MonthSummaryItem(BaseModel):
    """Serie cronológica agrupada por mes (YYYY-MM) y moneda."""

    mes: str
    moneda: str
    cantidad: int
    monto_total: float


class AvailableFilters(BaseModel):
    """Valores únicos disponibles en la base de datos para filtros del frontend."""

    areas: list[str]
    estados: list[str]
    monedas: list[str]
    meses: list[str]


class KpisResponse(BaseModel):
    """Respuesta consolidada del endpoint GET /api/v1/kpis."""

    total_transacciones: int
    totales_por_moneda: list[CurrencyTotalItem]
    por_estado: list[EstadoCountItem]
    por_area: list[AreaSummaryItem]
    por_mes: list[MonthSummaryItem]
    filtros_disponibles: AvailableFilters


class TransaccionItem(BaseModel):
    """Representación serializada de una transacción del Data Mart."""

    model_config = ConfigDict(from_attributes=True)

    id_transaccion: str
    fecha_emision: datetime
    area: str
    centro_costo: str
    proveedor: str
    descripcion: Optional[str] = None
    estado: str
    moneda: str
    monto_neto: float
    igv: float
    monto_total: float
    usuario_crea: Optional[str] = None


class PaginatedTransaccionesResponse(BaseModel):
    """Respuesta paginada de GET /api/v1/transacciones."""

    total: int
    page: int
    page_size: int
    total_pages: int
    items: list[TransaccionItem]
