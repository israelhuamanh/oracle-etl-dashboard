"""Orquestador del Pipeline ETL: Extractor -> Validator -> Transformer -> Loader."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Optional, Union

from sqlalchemy.orm import Session, sessionmaker

from app.db.database import SessionLocal, create_db_engine, create_session_factory, init_db
from app.etl.extractor import extract_file
from app.etl.loader import load_transactions, record_etl_run
from app.etl.transformer import transform_dataframe
from app.etl.validator import validate_dataframe


@dataclass(frozen=True)
class EtlResult:
    """Resumen estructurado del resultado de una ejecución del pipeline ETL."""

    run_id: int
    nombre_archivo: str
    filas_leidas: int
    filas_cargadas: int
    duplicados_eliminados: int
    estado: str
    fecha_ejecucion: datetime
    detalle_error: Optional[str] = None


def run_etl_pipeline(
    file_path: Union[str, Path],
    *,
    skiprows: Optional[int] = None,
    original_filename: Optional[str] = None,
    database_url: Optional[str] = None,
    session_factory: Optional[sessionmaker[Session]] = None,
) -> EtlResult:
    """Ejecuta el pipeline ETL completo de forma desacoplada y auditable.

    Flujo:
        1. Extract (`extractor.extract_file`)
        2. Validate (`validator.validate_dataframe`)
        3. Transform (`transformer.transform_dataframe`)
        4. Load (`loader.load_transactions`)

    Ante cualquier error en extracción, validación o transformación, se registra
    una entrada con estado `ERROR` en `etl_runs` sin alterar `transacciones` y se
    relanza la excepción para que el llamador decida cómo responder.
    """
    path = Path(file_path)
    nombre_archivo = original_filename or path.name

    # Resolver la fábrica de sesiones y asegurar que el esquema exista
    if session_factory is not None:
        local_session_factory = session_factory
        bind_engine = local_session_factory.kw.get("bind")
        if bind_engine is not None:
            init_db(bind_engine)
    elif database_url is not None:
        custom_engine = create_db_engine(database_url)
        init_db(custom_engine)
        local_session_factory = create_session_factory(custom_engine)
    else:
        init_db()
        local_session_factory = SessionLocal

    filas_leidas = 0
    duplicados_eliminados = 0

    try:
        # 1. Extracción
        raw_df = extract_file(path, skiprows=skiprows)
        filas_leidas = len(raw_df)

        # 2. Validación
        validate_dataframe(raw_df)

        # 3. Transformación y deduplicación
        clean_df, duplicados_eliminados = transform_dataframe(raw_df)
    except Exception as exc:
        with local_session_factory() as session:
            record_etl_run(
                session,
                nombre_archivo=nombre_archivo,
                filas_leidas=filas_leidas,
                filas_cargadas=0,
                duplicados_eliminados=duplicados_eliminados,
                estado="ERROR",
                detalle_error=str(exc),
            )
        raise

    # 4. Carga atómica e idempotente (maneja su propio rollback y registro en etl_runs)
    with local_session_factory() as session:
        etl_run = load_transactions(
            session,
            clean_df,
            nombre_archivo=nombre_archivo,
            filas_leidas=filas_leidas,
            duplicados_eliminados=duplicados_eliminados,
        )

    return EtlResult(
        run_id=etl_run.id,
        nombre_archivo=etl_run.nombre_archivo,
        filas_leidas=etl_run.filas_leidas,
        filas_cargadas=etl_run.filas_cargadas,
        duplicados_eliminados=etl_run.duplicados_eliminados,
        estado=etl_run.estado,
        fecha_ejecucion=etl_run.fecha_ejecucion,
        detalle_error=etl_run.detalle_error,
    )
