"""Endpoints de carga de archivos hacia el pipeline ETL y consulta de historial."""

from __future__ import annotations

import shutil
import tempfile
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.db.database import create_session_factory, get_db
from app.etl.extractor import SUPPORTED_EXTENSIONS
from app.etl.pipeline import run_etl_pipeline
from app.schemas.upload import EtlRunItem, UploadResponse
from app.services.analytics_service import get_etl_runs

router = APIRouter(tags=["ETL & Upload"])


@router.post(
    "/upload",
    response_model=UploadResponse,
    summary="Subir archivo CSV/Excel de Oracle Cloud y ejecutar ETL",
)
def upload_oracle_export(
    file: UploadFile = File(..., description="Archivo .csv, .xlsx o .xls exportado de Oracle Cloud"),
    skiprows: int = Form(0, ge=0, description="Filas iniciales opcionales a omitir"),
    db: Session = Depends(get_db),
) -> UploadResponse:
    """Orquesta la carga HTTP delegando el procesamiento al pipeline ETL desacoplado."""
    original_filename = Path(file.filename or "").name
    extension = Path(original_filename).suffix.lower()

    if not original_filename or extension not in SUPPORTED_EXTENSIONS:
        allowed = ", ".join(sorted(SUPPORTED_EXTENSIONS))
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Extensión de archivo no soportada ('{extension or 'sin extensión'}'). "
                f"Formatos permitidos: {allowed}"
            ),
        )

    temp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=extension) as tmp:
            shutil.copyfileobj(file.file, tmp)
            temp_path = Path(tmp.name)

        session_factory = create_session_factory(db.get_bind())
        result = run_etl_pipeline(
            temp_path,
            skiprows=skiprows if skiprows > 0 else None,
            original_filename=original_filename,
            session_factory=session_factory,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error interno al procesar el archivo: {exc}",
        ) from exc
    finally:
        file.file.close()
        if temp_path is not None and temp_path.exists():
            temp_path.unlink(missing_ok=True)

    return UploadResponse(
        run_id=result.run_id,
        nombre_archivo=result.nombre_archivo,
        estado=result.estado,
        filas_leidas=result.filas_leidas,
        filas_cargadas=result.filas_cargadas,
        duplicados_eliminados=result.duplicados_eliminados,
        fecha_ejecucion=result.fecha_ejecucion,
    )


@router.get(
    "/etl-runs",
    response_model=list[EtlRunItem],
    summary="Consultar historial de ejecuciones ETL",
)
def list_etl_runs(
    limit: int = Query(20, ge=1, le=100, description="Cantidad máxima de ejecuciones a retornar"),
    db: Session = Depends(get_db),
) -> list[EtlRunItem]:
    """Devuelve el historial de ejecuciones en `etl_runs` ordenado por fecha descendente."""
    return get_etl_runs(db, limit=limit)
