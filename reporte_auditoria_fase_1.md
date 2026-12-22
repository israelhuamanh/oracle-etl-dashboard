# Reporte de Auditoría — Fase 1: Base de Datos y Pipeline ETL Desacoplado

**Proyecto:** Automatización de Reportes Oracle Cloud (`oracle-etl-dashboard`)  
**Alcance:** Fase 1 — Capa de Base de Datos (SQLAlchemy 2.x) y Pipeline ETL desacoplado en Python  
**Estado:** Completado y verificado (en pausa esperando aprobación para Fase 2)

> [!NOTE]
> Cumpliendo la regla de control, no se ha implementado ningún componente de Fase 2 (FastAPI) ni Fase 3 (Frontend React).

---

## 1. Árbol de Archivos Creados y Diseño Desacoplado

```text
oracle-etl-dashboard/
├── .gitignore
├── data/
│   └── oracle_cloud_export.csv
└── backend/
    ├── .env.example
    ├── requirements.txt
    ├── run_etl.py
    ├── app/
    │   ├── __init__.py
    │   ├── db/
    │   │   ├── __init__.py
    │   │   ├── database.py
    │   │   └── models.py
    │   └── etl/
    │       ├── __init__.py
    │       ├── extractor.py
    │       ├── validator.py
    │       ├── transformer.py
    │       ├── loader.py
    │       └── pipeline.py
    └── tests/
        └── test_etl.py
```

### Arquitectura y desacoplamiento implementado

```mermaid
flowchart LR
    A["oracle_cloud_export.csv<br/>(UTF-8 BOM)"] --> B["extractor.py<br/>Lectura CSV/Excel"]
    B --> C["validator.py<br/>12 columnas obligatorias"]
    C --> D["transformer.py<br/>snake_case, nulos, deduplicación"]
    D --> E["loader.py<br/>UPSERT atómico + etl_runs"]
    E --> F[("Data Mart<br/>SQLite / PostgreSQL")]
```

- **Independencia total de frameworks web:** Ningún módulo importa FastAPI ni librerías HTTP. El orquestador [`run_etl_pipeline`](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/etl/pipeline.py#L31-L109) se invoca desde CLI ([run_etl.py](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/run_etl.py)), desde pruebas unitarias o, en Fase 2, desde un endpoint REST sin modificar la lógica ETL.
- **Responsabilidad única por módulo:**
  - [extractor.py](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/etl/extractor.py): [`extract_file`](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/etl/extractor.py#L14-L54) soporta `.csv` (`encoding="utf-8-sig"`) y `.xlsx`/`.xls` (con `skiprows` opcional).
  - [validator.py](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/etl/validator.py): [`validate_dataframe`](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/etl/validator.py#L22-L38) comprueba que el archivo no esté vacío y contenga las 12 columnas obligatorias, lanzando `ValueError` descriptivo con las columnas faltantes.
  - [transformer.py](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/etl/transformer.py): [`transform_dataframe`](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/etl/transformer.py#L51-L108) convierte encabezados a `snake_case`, recorta espacios, parsea `fecha_emision` a `datetime`, convierte montos a `Decimal(12, 2)`, normaliza nulos/vacíos en `centro_costo` y `proveedor` a `"SIN_ASIGNAR"`, y elimina duplicados por `id_transaccion`.
  - [loader.py](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/etl/loader.py): [`load_transactions`](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/etl/loader.py#L75-L133) aplica **UPSERT idempotente nativo** (compatible con SQLite y PostgreSQL) dentro de una transacción atómica con `rollback` ante fallos y registro obligatorio en `etl_runs`.
  - [database.py](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/db/database.py) y [models.py](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/db/models.py): SQLAlchemy 2.x leyendo `DATABASE_URL` desde `.env` (por defecto `sqlite:///./oracle_datamart.db`, compatible con PostgreSQL) con modelos [`Transaccion`](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/db/models.py#L20-L43) y [`EtlRun`](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/app/db/models.py#L46-L67).

---

## 2. Salida Real de la Ejecución del CLI

Comando ejecutado:

```bash
python backend/run_etl.py data/oracle_cloud_export.csv
```

Salida real obtenida:

```text
=== Ejecución ETL Completada ===
Run ID               : 1
Archivo              : oracle_cloud_export.csv
Estado               : OK
Filas leídas         : 20
Duplicados eliminados: 1
Filas cargadas       : 19
```

---

## 3. Salida Real de `pytest`

Comando ejecutado:

```bash
pytest -v backend/tests/test_etl.py
```

Salida real obtenida ([test_etl.py](file:///home/antigravity/israelhuamanh/oracle-etl-dashboard/backend/tests/test_etl.py)):

```text
============================= test session starts ==============================
platform linux -- Python 3.12.16, pytest-9.2.0, pluggy-1.7.0 -- /opt/pyenv/versions/3.12.16/bin/python3.12
cachedir: .pytest_cache
rootdir: /home/antigravity/israelhuamanh/oracle-etl-dashboard
plugins: anyio-4.16.0
collecting ... collected 5 items

backend/tests/test_etl.py::test_carga_exitosa_y_deduplicacion PASSED     [ 20%]
backend/tests/test_etl.py::test_idempotencia_doble_ejecucion PASSED      [ 40%]
backend/tests/test_etl.py::test_limpieza_de_nulos PASSED                 [ 60%]
backend/tests/test_etl.py::test_exactitud_numerica_por_moneda PASSED     [ 80%]
backend/tests/test_etl.py::test_manejo_errores_csv_invalido_conserva_datos_previos PASSED [100%]

============================== 5 passed in 1.69s ===============================
```

### Cobertura de casos obligatorios

| # | Prueba | Resultado | Validación |
|---|---|---|---|
| 1 | Carga exitosa y deduplicación | PASS | 20 filas leídas, 1 duplicado (`OC-2026-0004`) eliminado, 19 registros únicos guardados |
| 2 | Idempotencia (doble ejecución) | PASS | 19 registros en `transacciones` (no 38) y 2 registros `OK` en `etl_runs` |
| 3 | Limpieza de nulos | PASS | `OC-2026-0006.centro_costo == "SIN_ASIGNAR"` y `OC-2026-0015.proveedor == "SIN_ASIGNAR"` |
| 4 | Exactitud numérica | PASS | `PEN = 26597.20` y `USD = 3694.58` exactos |
| 5 | Manejo de errores | PASS | CSV sin `MONTO_TOTAL` lanza `ValueError`, registra `ERROR` en `etl_runs` y conserva las 19 filas previas |

---

## 4. Resumen de Verificación en Base de Datos (`oracle_datamart.db`)

### Conteo general y por estado (`transacciones`)

- **Total de registros únicos:** `19`

| Estado | Cantidad |
|---|---:|
| `APROBADO` | 13 |
| `PENDIENTE` | 3 |
| `EN_REVISION` | 2 |
| `ANULADO` | 1 |
| **Total** | **19** |

### Totales exactos por moneda

| Moneda | Monto Neto | IGV | Monto Total |
|---|---:|---:|---:|
| `PEN` | `22,540.00` | `4,057.20` | **`26,597.20`** |
| `USD` | `3,131.00` | `563.58` | **`3,694.58`** |

### Verificación de normalización de nulos

| `id_transaccion` | `centro_costo` | `proveedor` |
|---|---|---|
| `OC-2026-0006` | `SIN_ASIGNAR` | `Transportes Rapidos SRL` |
| `OC-2026-0015` | `CC-204` | `SIN_ASIGNAR` |

### Auditoría en `etl_runs`

| `id` | `nombre_archivo` | `fecha_ejecucion` (UTC) | `filas_leidas` | `filas_cargadas` | `duplicados_eliminados` | `estado` | `detalle_error` |
|---:|---|---|---:|---:|---:|---|---|
| 1 | `oracle_cloud_export.csv` | `2026-12-22 04:03:49.875321` | 20 | 19 | 1 | `OK` | `None` |

---

## 5. Confirmación de Pausa

> [!IMPORTANT]
> La **Fase 1** ha concluido satisfactoriamente. Quedo en pausa a la espera de tu confirmación para avanzar con el prompt de la **Fase 2 (Backend API con FastAPI)**.
