"""Módulo Loader: carga atómica con UPSERT idempotente y auditoría en etl_runs."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

import pandas as pd
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.db.models import EtlRun, Transaccion

TRANSACTION_COLUMNS: tuple[str, ...] = (
    "id_transaccion",
    "fecha_emision",
    "area",
    "centro_costo",
    "proveedor",
    "descripcion",
    "estado",
    "moneda",
    "monto_neto",
    "igv",
    "monto_total",
    "usuario_crea",
)


def _row_to_record(row: dict[str, Any]) -> dict[str, Any]:
    """Convierte una fila del DataFrame limpio en un diccionario listo para SQLAlchemy."""
    fecha = row["fecha_emision"]
    if isinstance(fecha, pd.Timestamp):
        fecha = fecha.to_pydatetime()
    elif not isinstance(fecha, datetime):
        fecha = pd.to_datetime(fecha).to_pydatetime()

    return {
        "id_transaccion": str(row["id_transaccion"]),
        "fecha_emision": fecha,
        "area": str(row["area"]),
        "centro_costo": str(row["centro_costo"]),
        "proveedor": str(row["proveedor"]),
        "descripcion": None if row["descripcion"] is None or pd.isna(row["descripcion"]) else str(row["descripcion"]),
        "estado": str(row["estado"]),
        "moneda": str(row["moneda"]),
        "monto_neto": row["monto_neto"],
        "igv": row["igv"],
        "monto_total": row["monto_total"],
        "usuario_crea": None if row["usuario_crea"] is None or pd.isna(row["usuario_crea"]) else str(row["usuario_crea"]),
    }


def record_etl_run(
    session: Session,
    *,
    nombre_archivo: str,
    filas_leidas: int,
    filas_cargadas: int,
    duplicados_eliminados: int,
    estado: str,
    detalle_error: Optional[str] = None,
) -> EtlRun:
    """Registra una entrada de auditoría en la tabla `etl_runs`."""
    run = EtlRun(
        nombre_archivo=nombre_archivo,
        filas_leidas=filas_leidas,
        filas_cargadas=filas_cargadas,
        duplicados_eliminados=duplicados_eliminados,
        estado=estado,
        detalle_error=detalle_error,
    )
    session.add(run)
    session.commit()
    session.refresh(run)
    return run


def load_transactions(
    session: Session,
    df: pd.DataFrame,
    *,
    nombre_archivo: str,
    filas_leidas: int,
    duplicados_eliminados: int,
) -> EtlRun:
    """Inserta o actualiza (UPSERT) transacciones de forma atómica y registra `etl_runs`.

    Si ocurre cualquier error durante la carga, realiza `rollback()` dejando intactos los
    registros previos en `transacciones` y registra un `EtlRun` con estado `ERROR`.
    """
    records = [_row_to_record(row) for row in df[list(TRANSACTION_COLUMNS)].to_dict(orient="records")]
    dialect_name = session.get_bind().dialect.name
    update_cols = [col for col in TRANSACTION_COLUMNS if col != "id_transaccion"]

    try:
        if records:
            if dialect_name == "postgresql":
                stmt = pg_insert(Transaccion).values(records)
                stmt = stmt.on_conflict_do_update(
                    index_elements=["id_transaccion"],
                    set_={col: getattr(stmt.excluded, col) for col in update_cols},
                )
                session.execute(stmt)
            elif dialect_name == "sqlite":
                stmt = sqlite_insert(Transaccion).values(records)
                stmt = stmt.on_conflict_do_update(
                    index_elements=["id_transaccion"],
                    set_={col: getattr(stmt.excluded, col) for col in update_cols},
                )
                session.execute(stmt)
            else:
                for rec in records:
                    session.merge(Transaccion(**rec))

        run = EtlRun(
            nombre_archivo=nombre_archivo,
            filas_leidas=filas_leidas,
            filas_cargadas=len(records),
            duplicados_eliminados=duplicados_eliminados,
            estado="OK",
            detalle_error=None,
        )
        session.add(run)
        session.commit()
        session.refresh(run)
        return run
    except Exception as exc:
        session.rollback()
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
