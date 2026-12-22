"""Pruebas automatizadas de la Fase 1: Base de Datos y Pipeline ETL desacoplado."""

from __future__ import annotations

import sys
from decimal import Decimal
from pathlib import Path

import pandas as pd
import pytest
from sqlalchemy import func, select

# Asegurar que `backend/` esté en sys.path al invocar pytest desde la raíz o desde backend/
BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.db.database import create_db_engine, create_session_factory, init_db  # noqa: E402
from app.db.models import EtlRun, Transaccion  # noqa: E402
from app.etl.pipeline import run_etl_pipeline  # noqa: E402

SAMPLE_CSV_PATH = REPO_ROOT / "data" / "oracle_cloud_export.csv"


@pytest.fixture()
def db_session_factory(tmp_path: Path):
    """Crea una base de datos SQLite temporal y aislada por cada prueba."""
    db_file = tmp_path / "test_oracle_datamart.db"
    engine = create_db_engine(f"sqlite:///{db_file}")
    init_db(engine)
    session_factory = create_session_factory(engine)
    yield session_factory
    engine.dispose()


def test_carga_exitosa_y_deduplicacion(db_session_factory):
    """1. Carga exitosa: lee 20 filas, elimina 1 duplicado (OC-2026-0004) y guarda 19 únicos."""
    result = run_etl_pipeline(SAMPLE_CSV_PATH, session_factory=db_session_factory)

    assert result.estado == "OK"
    assert result.filas_leidas == 20
    assert result.duplicados_eliminados == 1
    assert result.filas_cargadas == 19
    assert result.detalle_error is None

    with db_session_factory() as session:
        total_rows = session.scalar(select(func.count(Transaccion.id_transaccion)))
        oc_0004_count = session.scalar(
            select(func.count(Transaccion.id_transaccion)).where(
                Transaccion.id_transaccion == "OC-2026-0004"
            )
        )
        assert total_rows == 19
        assert oc_0004_count == 1


def test_idempotencia_doble_ejecucion(db_session_factory):
    """2. Idempotencia: dos ejecuciones seguidas mantienen 19 registros y 2 logs OK."""
    first = run_etl_pipeline(SAMPLE_CSV_PATH, session_factory=db_session_factory)
    second = run_etl_pipeline(SAMPLE_CSV_PATH, session_factory=db_session_factory)

    assert first.estado == "OK"
    assert second.estado == "OK"

    with db_session_factory() as session:
        total_rows = session.scalar(select(func.count(Transaccion.id_transaccion)))
        runs = session.scalars(select(EtlRun).order_by(EtlRun.id)).all()

        assert total_rows == 19
        assert len(runs) == 2
        assert all(run.estado == "OK" for run in runs)


def test_limpieza_de_nulos(db_session_factory):
    """3. Limpieza de nulos: OC-2026-0006 y OC-2026-0015 normalizados a 'SIN_ASIGNAR'."""
    run_etl_pipeline(SAMPLE_CSV_PATH, session_factory=db_session_factory)

    with db_session_factory() as session:
        tx_0006 = session.get(Transaccion, "OC-2026-0006")
        tx_0015 = session.get(Transaccion, "OC-2026-0015")

        assert tx_0006 is not None
        assert tx_0006.centro_costo == "SIN_ASIGNAR"

        assert tx_0015 is not None
        assert tx_0015.proveedor == "SIN_ASIGNAR"


def test_exactitud_numerica_por_moneda(db_session_factory):
    """4. Exactitud numérica: sum(monto_total) == 26597.20 (PEN) y 3694.58 (USD)."""
    run_etl_pipeline(SAMPLE_CSV_PATH, session_factory=db_session_factory)

    with db_session_factory() as session:
        rows = session.execute(
            select(
                Transaccion.moneda,
                func.sum(Transaccion.monto_neto),
                func.sum(Transaccion.igv),
                func.sum(Transaccion.monto_total),
            ).group_by(Transaccion.moneda)
        ).all()

        totals_by_currency = {
            moneda: {
                "neto": Decimal(str(neto)).quantize(Decimal("0.01")),
                "igv": Decimal(str(igv)).quantize(Decimal("0.01")),
                "total": Decimal(str(total)).quantize(Decimal("0.01")),
            }
            for moneda, neto, igv, total in rows
        }

        assert totals_by_currency["PEN"]["neto"] == Decimal("22540.00")
        assert totals_by_currency["PEN"]["igv"] == Decimal("4057.20")
        assert totals_by_currency["PEN"]["total"] == Decimal("26597.20")

        assert totals_by_currency["USD"]["neto"] == Decimal("3131.00")
        assert totals_by_currency["USD"]["igv"] == Decimal("563.58")
        assert totals_by_currency["USD"]["total"] == Decimal("3694.58")


def test_manejo_errores_csv_invalido_conserva_datos_previos(db_session_factory, tmp_path: Path):
    """5. Manejo de errores: CSV sin MONTO_TOTAL lanza ValueError, registra ERROR y preserva 19 filas."""
    # Primera carga válida
    run_etl_pipeline(SAMPLE_CSV_PATH, session_factory=db_session_factory)

    # Generar CSV inválido eliminando la columna MONTO_TOTAL
    df_invalid = pd.read_csv(SAMPLE_CSV_PATH, encoding="utf-8-sig").drop(columns=["MONTO_TOTAL"])
    invalid_csv = tmp_path / "invalid_missing_monto_total.csv"
    df_invalid.to_csv(invalid_csv, index=False, encoding="utf-8-sig")

    with pytest.raises(ValueError, match="MONTO_TOTAL"):
        run_etl_pipeline(invalid_csv, session_factory=db_session_factory)

    with db_session_factory() as session:
        total_rows = session.scalar(select(func.count(Transaccion.id_transaccion)))
        runs = session.scalars(select(EtlRun).order_by(EtlRun.id)).all()

        assert total_rows == 19
        assert len(runs) == 2
        assert runs[0].estado == "OK"
        assert runs[1].estado == "ERROR"
        assert runs[1].nombre_archivo == invalid_csv.name
        assert runs[1].filas_cargadas == 0
        assert runs[1].detalle_error is not None
        assert "MONTO_TOTAL" in runs[1].detalle_error
