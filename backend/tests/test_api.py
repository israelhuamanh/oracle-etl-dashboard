"""Pruebas de integración de la Fase 2: Backend API REST con FastAPI."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Generator

import pandas as pd
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

# Asegurar que `backend/` esté en sys.path al invocar pytest desde la raíz o desde backend/
BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.db.database import create_db_engine, create_session_factory, get_db, init_db  # noqa: E402
from app.main import app  # noqa: E402

SAMPLE_CSV_PATH = REPO_ROOT / "data" / "oracle_cloud_export.csv"


@pytest.fixture()
def client(tmp_path: Path) -> Generator[TestClient, None, None]:
    """Crea un TestClient con una base de datos SQLite temporal y aislada por prueba."""
    db_file = tmp_path / "test_api_datamart.db"
    engine = create_db_engine(f"sqlite:///{db_file}")
    init_db(engine)
    testing_session_local = create_session_factory(engine)

    def override_get_db() -> Generator[Session, None, None]:
        db = testing_session_local()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def _upload_sample_csv(client: TestClient):
    """Helper para subir data/oracle_cloud_export.csv mediante POST /api/v1/upload."""
    with SAMPLE_CSV_PATH.open("rb") as f:
        return client.post(
            "/api/v1/upload",
            files={"file": ("oracle_cloud_export.csv", f, "text/csv")},
        )


def test_health_endpoint(client: TestClient):
    """1. GET /api/v1/health responde 200 OK y confirma conexión a BD."""
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_upload_csv_valido(client: TestClient):
    """2. POST /api/v1/upload procesa oracle_cloud_export.csv con nombre real y conteos exactos."""
    response = _upload_sample_csv(client)
    assert response.status_code == 200
    body = response.json()

    assert body["nombre_archivo"] == "oracle_cloud_export.csv"
    assert body["estado"] == "OK"
    assert body["filas_leidas"] == 20
    assert body["duplicados_eliminados"] == 1
    assert body["filas_cargadas"] == 19
    assert isinstance(body["run_id"], int)
    assert body["fecha_ejecucion"] is not None


def test_idempotencia_via_api(client: TestClient):
    """3. Subir el mismo CSV dos veces mantiene 19 transacciones y registra 2 runs OK."""
    r1 = _upload_sample_csv(client)
    r2 = _upload_sample_csv(client)
    assert r1.status_code == 200
    assert r2.status_code == 200

    kpis_resp = client.get("/api/v1/kpis")
    assert kpis_resp.status_code == 200
    assert kpis_resp.json()["total_transacciones"] == 19

    runs_resp = client.get("/api/v1/etl-runs")
    assert runs_resp.status_code == 200
    runs = runs_resp.json()
    assert len(runs) == 2
    assert all(run["estado"] == "OK" for run in runs)
    assert all(run["nombre_archivo"] == "oracle_cloud_export.csv" for run in runs)


def test_csv_invalido_via_api_preserva_datos(client: TestClient, tmp_path: Path):
    """4. CSV sin MONTO_TOTAL responde 400, registra ERROR en etl-runs y conserva 19 filas."""
    assert _upload_sample_csv(client).status_code == 200

    df_invalid = pd.read_csv(SAMPLE_CSV_PATH, encoding="utf-8-sig").drop(columns=["MONTO_TOTAL"])
    invalid_csv = tmp_path / "invalid_no_monto_total.csv"
    df_invalid.to_csv(invalid_csv, index=False, encoding="utf-8-sig")

    with invalid_csv.open("rb") as f:
        err_resp = client.post(
            "/api/v1/upload",
            files={"file": ("invalid_no_monto_total.csv", f, "text/csv")},
        )

    assert err_resp.status_code == 400
    assert "MONTO_TOTAL" in err_resp.json()["detail"]

    # Los 19 registros previos permanecen intactos
    kpis_resp = client.get("/api/v1/kpis")
    assert kpis_resp.status_code == 200
    assert kpis_resp.json()["total_transacciones"] == 19

    # El historial refleja la corrida ERROR más reciente y la OK previa
    runs = client.get("/api/v1/etl-runs").json()
    assert len(runs) == 2
    assert runs[0]["estado"] == "ERROR"
    assert runs[0]["nombre_archivo"] == "invalid_no_monto_total.csv"
    assert "MONTO_TOTAL" in runs[0]["detalle_error"]
    assert runs[1]["estado"] == "OK"


@pytest.mark.parametrize(
    ("filename", "content_type"),
    [
        ("notas.txt", "text/plain"),
        ("reporte.pdf", "application/pdf"),
    ],
)
def test_extension_no_soportada(client: TestClient, filename: str, content_type: str):
    """5. Subir .txt o .pdf responde 400 Bad Request sin registrar basura en etl_runs."""
    response = client.post(
        "/api/v1/upload",
        files={"file": (filename, b"contenido invalido", content_type)},
    )
    assert response.status_code == 400
    assert "no soportada" in response.json()["detail"].lower()

    # No se debe haber registrado ningún run basura
    assert client.get("/api/v1/etl-runs").json() == []


def test_kpis_sin_filtros_exactitud_financiera(client: TestClient):
    """6. Verifica totales exactos por moneda, estados y desglose mensual en /api/v1/kpis."""
    assert _upload_sample_csv(client).status_code == 200

    response = client.get("/api/v1/kpis")
    assert response.status_code == 200
    data = response.json()

    assert data["total_transacciones"] == 19

    totales_moneda = {item["moneda"]: item for item in data["totales_por_moneda"]}
    assert totales_moneda["PEN"]["monto_neto"] == 22540.00
    assert totales_moneda["PEN"]["igv"] == 4057.20
    assert totales_moneda["PEN"]["monto_total"] == 26597.20
    assert totales_moneda["USD"]["monto_neto"] == 3131.00
    assert totales_moneda["USD"]["igv"] == 563.58
    assert totales_moneda["USD"]["monto_total"] == 3694.58

    por_estado = {item["estado"]: item["cantidad"] for item in data["por_estado"]}
    assert por_estado == {
        "APROBADO": 13,
        "PENDIENTE": 3,
        "EN_REVISION": 2,
        "ANULADO": 1,
    }

    por_mes = {(item["mes"], item["moneda"]): item["monto_total"] for item in data["por_mes"]}
    assert por_mes[("2026-11", "PEN")] == 23600.00
    assert por_mes[("2026-11", "USD")] == 1723.39
    assert por_mes[("2026-12", "PEN")] == 2997.20
    assert por_mes[("2026-12", "USD")] == 1971.19

    filtros = data["filtros_disponibles"]
    assert set(filtros["monedas"]) == {"PEN", "USD"}
    assert set(filtros["meses"]) == {"2026-11", "2026-12"}
    assert "TI" in filtros["areas"]


def test_filtros_combinados_y_paginacion(client: TestClient):
    """7. Prueba filtros combinados en /kpis y /transacciones + búsqueda y paginación."""
    assert _upload_sample_csv(client).status_code == 200

    # Filtros combinados en /kpis: area=TI, moneda=USD, mes=2026-12 -> solo OC-2026-0018 (496.19)
    kpis_filtered = client.get(
        "/api/v1/kpis",
        params={"area": "TI", "moneda": "USD", "mes": "2026-12"},
    )
    assert kpis_filtered.status_code == 200
    kpis_data = kpis_filtered.json()
    assert kpis_data["total_transacciones"] == 1
    assert len(kpis_data["totales_por_moneda"]) == 1
    assert kpis_data["totales_por_moneda"][0]["moneda"] == "USD"
    assert kpis_data["totales_por_moneda"][0]["monto_total"] == 496.19

    # Búsqueda parcial search=CloudPeru -> OC-2026-0002, OC-2026-0009, OC-2026-0018 (3 registros)
    tx_search = client.get(
        "/api/v1/transacciones",
        params={"search": "CloudPeru", "page": 1, "page_size": 2},
    )
    assert tx_search.status_code == 200
    page1 = tx_search.json()
    assert page1["total"] == 3
    assert page1["page"] == 1
    assert page1["page_size"] == 2
    assert page1["total_pages"] == 2
    assert len(page1["items"]) == 2
    # Orden descendente por fecha_emision: OC-2026-0018 (2026-12-05) debe ser el primero
    assert page1["items"][0]["id_transaccion"] == "OC-2026-0018"

    # Página 2 de search=CloudPeru
    tx_page2 = client.get(
        "/api/v1/transacciones",
        params={"search": "CloudPeru", "page": 2, "page_size": 2},
    )
    assert tx_page2.status_code == 200
    page2 = tx_page2.json()
    assert len(page2["items"]) == 1
    assert page2["items"][0]["id_transaccion"] == "OC-2026-0002"

    # Filtros combinados en /transacciones
    tx_combo = client.get(
        "/api/v1/transacciones",
        params={"area": "TI", "moneda": "USD", "mes": "2026-12", "search": "CloudPeru"},
    )
    assert tx_combo.status_code == 200
    combo = tx_combo.json()
    assert combo["total"] == 1
    assert combo["items"][0]["id_transaccion"] == "OC-2026-0018"


def test_swagger_docs_disponible(client: TestClient):
    """Verifica que Swagger UI (/docs) y el esquema OpenAPI (/openapi.json) respondan 200 OK."""
    docs_resp = client.get("/docs")
    assert docs_resp.status_code == 200
    assert "swagger" in docs_resp.text.lower()

    openapi_resp = client.get("/openapi.json")
    assert openapi_resp.status_code == 200
    paths = openapi_resp.json()["paths"]
    for expected_path in (
        "/api/v1/health",
        "/api/v1/upload",
        "/api/v1/etl-runs",
        "/api/v1/kpis",
        "/api/v1/transacciones",
    ):
        assert expected_path in paths
