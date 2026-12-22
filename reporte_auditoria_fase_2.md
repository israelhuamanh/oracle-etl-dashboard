# Reporte de Auditoría — Fase 2: Backend API REST (FastAPI) y Control de Versiones (Git)

**Proyecto:** Automatización de Reportes Oracle Cloud (`oracle-etl-dashboard`)  
**Alcance:** Regularización de commits de Fase 1 + Capa Backend API REST (FastAPI + Pydantic v2 + SQLAlchemy)  
**Estado:** Completado y verificado (en pausa esperando aprobación para Fase 3)

> [!NOTE]
> Cumpliendo la regla de alcance, **no** se ha creado ningún código de Frontend (React/Vite/Tailwind) y **no** se ha ejecutado `git push`.

---

## 1. Historial Real de Commits (`git log --oneline --decorate`)

Se regularizaron los 5 commits atómicos de la **Fase 1** antes de iniciar la **Fase 2**, y posteriormente se registró un commit atómico por cada bloque funcional de la Fase 2 (sin `git push`):

```text
a4bb93e (HEAD -> main) test(api): add integration tests covering all FastAPI endpoints, filters, and error cases
92d01c4 feat(api): add FastAPI app with CORS, health, upload, etl-runs, kpis, and transactions routers
99b1c63 feat(api): implement SQL-aggregated analytics service for kpis, transactions, and etl runs
9a74e37 feat(api): add Pydantic v2 schemas for upload, etl-runs, kpis, and transactions
511b192 chore(api): add FastAPI deps, get_db dependency, and original_filename support
d1b698f test(etl): add unit tests and phase 1 audit report
2a3ef14 feat(etl): implement decoupled ETL pipeline and CLI runner
6beb83c feat(db): implement SQLAlchemy 2.x connection and data mart models
68013aa feat(data): add simulated Oracle Cloud CSV dataset
20f682c chore: configure repository gitignore, dependencies and env template
```

*(Nota: Este reporte se agrega inmediatamente en el commit siguiente: `docs(audit): add phase 2 audit report`.)*

---

## 2. Árbol de Archivos Actualizado y Verificación de Desacoplamiento

```text
oracle-etl-dashboard/
├── .gitignore
├── reporte_auditoria_fase_1.md
├── reporte_auditoria_fase_2.md
├── data/
│   └── oracle_cloud_export.csv
└── backend/
    ├── .env.example
    ├── requirements.txt
    ├── run_etl.py
    ├── app/
    │   ├── __init__.py
    │   ├── main.py
    │   ├── api/
    │   │   ├── __init__.py
    │   │   ├── routes_health.py
    │   │   ├── routes_upload.py
    │   │   └── routes_analytics.py
    │   ├── db/
    │   │   ├── __init__.py
    │   │   ├── database.py
    │   │   └── models.py
    │   ├── etl/
    │   │   ├── __init__.py
    │   │   ├── extractor.py
    │   │   ├── validator.py
    │   │   ├── transformer.py
    │   │   ├── loader.py
    │   │   └── pipeline.py
    │   ├── schemas/
    │   │   ├── __init__.py
    │   │   ├── upload.py
    │   │   └── analytics.py
    │   └── services/
    │       ├── __init__.py
    │       └── analytics_service.py
    └── tests/
        ├── test_etl.py
        └── test_api.py
```

### Verificación de desacoplamiento por capas

- **Endpoints `GET` 100% SQL:** [routes_analytics.py](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/api/routes_analytics.py) y [analytics_service.py](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/services/analytics_service.py) nunca leen archivos CSV/Excel ni cargan el dataset en `pandas`; todas las métricas se calculan vía consultas SQL agregadas sobre `transacciones` y `etl_runs` (portables entre SQLite y PostgreSQL).
- **Orquestación HTTP limpia en `POST /api/v1/upload`:** [routes_upload.py](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/api/routes_upload.py) valida la extensión (`.csv`, `.xlsx`, `.xls`), persiste temporalmente el archivo, invoca [`run_etl_pipeline`](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/etl/pipeline.py#L31-L111) pasando `original_filename` y elimina el archivo temporal en un bloque `finally`.
- **Regla financiera aplicada:** `totales_por_moneda`, `por_area` y `por_mes` agrupan estrictamente por `moneda` sin mezclar `PEN` y `USD`.
- **SQLite/PostgreSQL + FastAPI:** [database.py](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/db/database.py) mantiene `connect_args={"check_same_thread": False}` para SQLite y expone la dependencia [`get_db`](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/db/database.py#L72-L78).

---

## 3. Salida Real de `pytest -v backend/tests/` (Fase 1 + Fase 2)

```text
============================= test session starts ==============================
platform linux -- Python 3.12.16, pytest-9.2.0, pluggy-1.7.0 -- /opt/pyenv/versions/3.12.16/bin/python3.12
cachedir: .pytest_cache
rootdir: /home/antigravity/israelhuamanh/oracle-etl-dashboard
plugins: anyio-4.16.0
collecting ... collected 14 items

backend/tests/test_api.py::test_health_endpoint PASSED                   [  7%]
backend/tests/test_api.py::test_upload_csv_valido PASSED                 [ 14%]
backend/tests/test_api.py::test_idempotencia_via_api PASSED              [ 21%]
backend/tests/test_api.py::test_csv_invalido_via_api_preserva_datos PASSED [ 28%]
backend/tests/test_api.py::test_extension_no_soportada[notas.txt-text/plain] PASSED [ 35%]
backend/tests/test_api.py::test_extension_no_soportada[reporte.pdf-application/pdf] PASSED [ 42%]
backend/tests/test_api.py::test_kpis_sin_filtros_exactitud_financiera PASSED [ 50%]
backend/tests/test_api.py::test_filtros_combinados_y_paginacion PASSED   [ 57%]
backend/tests/test_api.py::test_swagger_docs_disponible PASSED           [ 64%]
backend/tests/test_etl.py::test_carga_exitosa_y_deduplicacion PASSED     [ 71%]
backend/tests/test_etl.py::test_idempotencia_doble_ejecucion PASSED      [ 78%]
backend/tests/test_etl.py::test_limpieza_de_nulos PASSED                 [ 85%]
backend/tests/test_etl.py::test_exactitud_numerica_por_moneda PASSED     [ 92%]
backend/tests/test_etl.py::test_manejo_errores_csv_invalido_conserva_datos_previos PASSED [100%]

======================== 14 passed, 1 warning in 4.47s =========================
```

---

## 4. Muestra Real de Respuestas JSON (`oracle_cloud_export.csv`)

### `POST /api/v1/upload` (`200 OK`)

```json
{
  "run_id": 1,
  "nombre_archivo": "oracle_cloud_export.csv",
  "estado": "OK",
  "filas_leidas": 20,
  "filas_cargadas": 19,
  "duplicados_eliminados": 1,
  "fecha_ejecucion": "2026-12-22T04:18:36.436050"
}
```

### `GET /api/v1/kpis` (`200 OK`)

```json
{
  "total_transacciones": 19,
  "totales_por_moneda": [
    {
      "moneda": "PEN",
      "cantidad": 14,
      "monto_neto": 22540.0,
      "igv": 4057.2,
      "monto_total": 26597.2
    },
    {
      "moneda": "USD",
      "cantidad": 5,
      "monto_neto": 3131.0,
      "igv": 563.58,
      "monto_total": 3694.58
    }
  ],
  "por_estado": [
    { "estado": "APROBADO", "cantidad": 13 },
    { "estado": "PENDIENTE", "cantidad": 3 },
    { "estado": "EN_REVISION", "cantidad": 2 },
    { "estado": "ANULADO", "cantidad": 1 }
  ],
  "por_area": [
    { "area": "Finanzas", "moneda": "PEN", "cantidad": 1, "monto_total": 5310.0 },
    { "area": "Finanzas", "moneda": "USD", "cantidad": 1, "monto_total": 1475.0 },
    { "area": "Logistica", "moneda": "PEN", "cantidad": 4, "monto_total": 4625.6 },
    { "area": "Marketing", "moneda": "PEN", "cantidad": 1, "monto_total": 2891.0 },
    { "area": "Marketing", "moneda": "USD", "cantidad": 1, "monto_total": 1050.2 },
    { "area": "Operaciones", "moneda": "PEN", "cantidad": 4, "monto_total": 5133.0 },
    { "area": "RRHH", "moneda": "PEN", "cantidad": 2, "monto_total": 4248.0 },
    { "area": "TI", "moneda": "PEN", "cantidad": 2, "monto_total": 4389.6 },
    { "area": "TI", "moneda": "USD", "cantidad": 3, "monto_total": 1169.38 }
  ],
  "por_mes": [
    { "mes": "2026-11", "moneda": "PEN", "cantidad": 12, "monto_total": 23600.0 },
    { "mes": "2026-11", "moneda": "USD", "cantidad": 3, "monto_total": 1723.39 },
    { "mes": "2026-12", "moneda": "PEN", "cantidad": 2, "monto_total": 2997.2 },
    { "mes": "2026-12", "moneda": "USD", "cantidad": 2, "monto_total": 1971.19 }
  ],
  "filtros_disponibles": {
    "areas": ["Finanzas", "Logistica", "Marketing", "Operaciones", "RRHH", "TI"],
    "estados": ["ANULADO", "APROBADO", "EN_REVISION", "PENDIENTE"],
    "monedas": ["PEN", "USD"],
    "meses": ["2026-11", "2026-12"]
  }
}
```

### `GET /api/v1/etl-runs` (`200 OK`)

```json
[
  {
    "id": 1,
    "nombre_archivo": "oracle_cloud_export.csv",
    "fecha_ejecucion": "2026-12-22T04:18:36.436050",
    "filas_leidas": 20,
    "filas_cargadas": 19,
    "duplicados_eliminados": 1,
    "estado": "OK",
    "detalle_error": null
  }
]
```

---

## 5. Verificación de Swagger (`/docs`) y Comando para Levantar el Servidor

- **Verificación automatizada:**
  - `GET /docs` → `200 OK` (Swagger UI operativo).
  - `GET /openapi.json` → `200 OK` exponiendo los 5 endpoints registrados: `/api/v1/health`, `/api/v1/upload`, `/api/v1/etl-runs`, `/api/v1/kpis`, `/api/v1/transacciones`.
- **CORS configurado** en [main.py](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/main.py) para `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:3000` (sobrescribible vía `CORS_ORIGINS`).
- **Comando exacto para levantar el servidor localmente:**

```bash
uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000 --reload
```

*(Una vez iniciado, la documentación interactiva estará disponible en `/docs`.)*

---

## 6. Confirmación de Pausa

> [!IMPORTANT]
> La **Fase 2 (Backend API REST con FastAPI y Control de Versiones)** ha terminado y todas las pruebas (14/14) se encuentran en verde. Quedo en pausa a la espera de tu aprobación explícita para iniciar la **Fase 3 (Frontend React + TypeScript + Tailwind)**.
