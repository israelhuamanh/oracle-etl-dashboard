"""Schemas Pydantic v2 para health check, carga de archivos y auditoría ETL."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class HealthResponse(BaseModel):
    """Respuesta del endpoint de estado del servicio y conexión a BD."""

    status: str
    database: str


class UploadResponse(BaseModel):
    """Resumen de ejecución retornado por POST /api/v1/upload."""

    run_id: int
    nombre_archivo: str
    estado: str
    filas_leidas: int
    filas_cargadas: int
    duplicados_eliminados: int
    fecha_ejecucion: datetime


class EtlRunItem(BaseModel):
    """Representación serializada de un registro de la tabla etl_runs."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre_archivo: str
    fecha_ejecucion: datetime
    filas_leidas: int
    filas_cargadas: int
    duplicados_eliminados: int
    estado: str
    detalle_error: Optional[str] = None
