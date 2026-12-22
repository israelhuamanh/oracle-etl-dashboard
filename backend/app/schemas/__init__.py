"""Schemas Pydantic v2 para contratos de entrada/salida de la API REST."""

from .analytics import (
    AreaSummaryItem,
    AvailableFilters,
    CurrencyTotalItem,
    EstadoCountItem,
    KpisResponse,
    MonthSummaryItem,
    PaginatedTransaccionesResponse,
    TransaccionItem,
)
from .upload import EtlRunItem, HealthResponse, UploadResponse

__all__ = [
    "HealthResponse",
    "UploadResponse",
    "EtlRunItem",
    "CurrencyTotalItem",
    "EstadoCountItem",
    "AreaSummaryItem",
    "MonthSummaryItem",
    "AvailableFilters",
    "KpisResponse",
    "TransaccionItem",
    "PaginatedTransaccionesResponse",
]
