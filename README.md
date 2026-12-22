# Oracle Cloud ETL & Analytics Dashboard

Sistema web automatizado para recibir exportaciones de **Oracle Cloud** (`.csv`, `.xlsx`, `.xls`), validar y limpiar los datos mediante un **pipeline ETL desacoplado**, persistirlos de forma idempotente en un Data Mart SQL y visualizar KPIs ejecutivos, gráficos interactivos y detalle de transacciones con **separación financiera estricta entre monedas (`PEN` y `USD`)**.

---

## Arquitectura: Pipeline Desacoplado por Capas

```text
[Oracle Cloud Export (.csv / .xlsx / .xls)]
        │
        ▼
┌─────────────────────────────────────────┐
│ 1. CAPA ETL (Python + pandas + openpyxl)│
│    Extractor → Validator → Transformer  │
│    → Loader (UPSERT atómico idempotente)│
└───────────────────┬─────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────┐
│ 2. DATA MART (SQLAlchemy 2.x)           │
│    SQLite (local) / PostgreSQL (prod)   │
│    - transacciones                      │
│    - etl_runs (auditoría OK / ERROR)    │
└───────────────────┬─────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────┐
│ 3. BACKEND API REST (FastAPI + Pydantic)│
│    - GET  /api/v1/health                │
│    - POST /api/v1/upload                │
│    - GET  /api/v1/etl-runs              │
│    - GET  /api/v1/kpis                  │
│    - GET  /api/v1/transacciones         │
└───────────────────┬─────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────┐
│ 4. FRONTEND WEB (React + TS + Tailwind) │
│    - Vista Cargar Datos (Drag & Drop)   │
│    - Historial de ejecuciones ETL       │
│    - Dashboard KPIs, filtros y Recharts │
│    - Tabla paginada con buscador        │
└─────────────────────────────────────────┘
```

### Principios clave de diseño
- **Desacoplamiento estricto:** La capa ETL (`backend/app/etl/`) no depende de ningún framework web y puede ejecutarse desde CLI o desde FastAPI.
- **Consultas 100% SQL en analítica:** Los endpoints `GET` consultan exclusivamente el Data Mart SQL (`transacciones` y `etl_runs`), jamás archivos planos.
- **Idempotencia y seguridad transaccional:** Las cargas usan **UPSERT** por `id_transaccion` dentro de una transacción atómica; si un archivo es inválido, se ejecuta `rollback`, se registra `ERROR` en `etl_runs` y los datos previos del dashboard permanecen intactos.
- **Regla financiera:** Nunca se suman montos en `PEN` y `USD` mezclados; todos los KPIs y gráficos separan ambas monedas.

---

## Estructura del Proyecto

```text
oracle-etl-dashboard/
├── data/
│   └── oracle_cloud_export.csv     # Dataset simulado (20 filas crudas, 19 únicas)
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── run_etl.py                  # Ejecución CLI aislada del ETL
│   ├── app/
│   │   ├── main.py                 # FastAPI, CORS, lifespan y routers /api/v1
│   │   ├── api/                    # routes_health, routes_upload, routes_analytics
│   │   ├── db/                     # database.py (SQLite/PostgreSQL), models.py
│   │   ├── etl/                    # extractor, validator, transformer, loader, pipeline
│   │   ├── schemas/                # Contratos Pydantic v2
│   │   └── services/               # analytics_service.py (agregaciones SQL)
│   └── tests/
│       ├── test_etl.py             # Pruebas unitarias Fase 1
│       └── test_api.py             # Pruebas de integración API Fase 2
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── App.tsx
│       ├── types/api.ts
│       ├── services/apiClient.ts
│       └── components/             # Navbar, UploadPanel, EtlHistoryTable,
│                                   # FilterBar, KpiCards, ChartsSection, TransactionsTable
├── reporte_auditoria_fase_1.md
├── reporte_auditoria_fase_2.md
└── reporte_auditoria_fase_3.md
```

---

## 1. Levantar el Backend (FastAPI) y Ejecutar Pruebas

### Requisitos
- Python 3.11+

### Instalación y configuración
```bash
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
```

Variables configurables en `backend/.env`:
- `DATABASE_URL`: Por defecto `sqlite:///./oracle_datamart.db` (compatible con PostgreSQL: `postgresql+psycopg2://usuario:clave@localhost:5432/oracle_datamart`).
- `CORS_ORIGINS`: Orígenes permitidos separados por comas (por defecto `http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000`).

### Ejecutar el servidor API
```bash
uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000 --reload
```
- Documentación interactiva Swagger UI: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/v1/health`

### Ejecutar pruebas automatizadas (`pytest`)
```bash
pytest -v backend/tests/
```

### Ejecutar el ETL de forma aislada (CLI)
```bash
python backend/run_etl.py data/oracle_cloud_export.csv
```

---

## 2. Levantar el Frontend (React + TypeScript + Tailwind CSS)

### Requisitos
- Node.js 20+ y npm

### Instalación y configuración
```bash
cd frontend
npm install
cp .env.example .env
```

Variable en `frontend/.env`:
- `VITE_API_BASE_URL=http://localhost:8000/api/v1` (también se incluye proxy de desarrollo `/api` en `vite.config.ts`).

### Servidor de desarrollo
```bash
npm run dev
```
Disponible en `http://localhost:5173`.

### Build de producción (verificación TypeScript + Vite)
```bash
npm run build
```

---

## 3. Probar el Flujo Completo con `data/oracle_cloud_export.csv`

1. Levanta el **Backend** en el puerto `8000` y el **Frontend** en el puerto `5173`.
2. Abre `http://localhost:5173` y confirma el indicador verde **API Conectada** en la barra superior.
3. Ve a la pestaña **Cargar Datos** y arrastra el archivo `data/oracle_cloud_export.csv`.
4. Haz clic en **Procesar y Cargar Datos**. Verás la tarjeta verde de resumen:
   - **Filas leídas:** `20`
   - **Duplicados eliminados:** `1` (`OC-2026-0004`)
   - **Filas cargadas:** `19`
5. Haz clic en **Ver Dashboard actualizado** y valida:
   - **Total Transacciones:** `19` (`14 en PEN · 5 en USD`)
   - **Total PEN:** `S/ 26,597.20` (`Neto: S/ 22,540.00`, `IGV: S/ 4,057.20`)
   - **Total USD:** `$ 3,694.58` (`Neto: $ 3,131.00`, `IGV: $ 563.58`)
   - **Gráficos:** Monto por Área (PEN/USD separados), Distribución por Estado (`APROBADO: 13`, `PENDIENTE: 3`, `EN_REVISION: 2`, `ANULADO: 1`) y Evolución Mensual (`2026-11` y `2026-12`).
   - **Filtros y Tabla:** Filtra por `Área: TI`, `Moneda: USD`, busca `CloudPeru` y navega entre páginas.
6. Prueba subir un CSV sin la columna `MONTO_TOTAL`: la interfaz mostrará una alerta roja clara, registrará `ERROR` en el **Historial de Ejecuciones ETL** y el dashboard conservará intactas las `19` transacciones previas.
