# Oracle Cloud ETL & Analytics Dashboard

![CI](https://github.com/israelhuamanh/oracle-etl-dashboard/actions/workflows/ci.yml/badge.svg)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Google Cloud Run](https://img.shields.io/badge/Google_Cloud_Run-Firestore-4285F4?logo=googlecloud&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-slate)

Sistema web automatizado para la ingesta, validación, limpieza, almacenamiento idempotente y visualización ejecutiva de exportaciones de **Oracle Cloud** (`.csv`, `.xlsx`, `.xls`), diseñado bajo una **arquitectura de pipeline desacoplado por capas** y con **separación financiera estricta por moneda (`PEN` y `USD`)**.

**Demo en vivo (Google Cloud Run):** https://oracle-etl-dashboard-947379232853.us-east1.run.app

---

## Características Principales

- **Ingesta Drag & Drop con Validación Estricta:** Soporta `.csv` (UTF-8 con BOM) y `.xlsx`/`.xls` con `skiprows` opcional para encabezados de reportes formateados.
- **Limpieza y Deduplicación Automática:** Normaliza campos vacíos (`CENTRO_COSTO`, `PROVEEDOR` → `"SIN_ASIGNAR"`), recorta espacios, valida tipos monetarios y fechas, y descarta duplicados por `ID_TRANSACCION`.
- **Idempotencia y Tolerancia a Fallos:** Aplica cargas **UPSERT** atómicas; si un archivo es inválido (por ejemplo, falta una columna obligatoria), revierte la operación, registra `ERROR` en el historial de auditoría (`etl_runs`) y mantiene intactos los datos previos del dashboard.
- **Regla Financiera Estricta:** Nunca mezcla montos en soles (`PEN`) y dólares (`USD`); todos los KPIs y gráficos presentan totales separados con desglose de Neto e IGV.
- **Dashboard Analítico Interactivo:** Tarjetas KPI, filtros combinables (`Área`, `Estado`, `Moneda`, `Mes`), gráficos interactivos con **Recharts** (Monto por Área, Distribución por Estado y Evolución Mensual) y tabla paginada con buscador en tiempo real.
- **Doble Modalidad de Ejecución:**
  - **On-Premise / Local:** Pipeline ETL en Python (`pandas` + `openpyxl`) + Data Mart SQL (`SQLAlchemy 2.x` para SQLite/PostgreSQL) + API REST (`FastAPI`).
  - **Nube (Google Cloud Run + Firebase):** Frontend React servido con Express (`server.js`), autenticación con **Google Sign-In** (Firebase Auth) y persistencia por usuario en **Firestore Enterprise** con reglas de seguridad auditadas (`firestore.rules`).

---

## Arquitectura Desacoplada

```text
[Oracle Cloud Export (.csv / .xlsx / .xls)]
        │
        ▼
┌─────────────────────────────────────────┐
│ 1. CAPA ETL (Validación & Limpieza)     │
│    Extractor → Validator → Transformer  │
│    → Loader (UPSERT idempotente)        │
└───────────────────┬─────────────────────┘
                    │
        ┌───────────┴───────────┐
        ▼                       ▼
┌────────────────────┐  ┌─────────────────────────┐
│ Data Mart SQL      │  │ Cloud Storage (Nube)    │
│ SQLite / PostgreSQL│  │ Firestore Enterprise    │
│ - transacciones    │  │ + Firebase Auth         │
│ - etl_runs         │  │ + firestore.rules       │
└─────────┬──────────┘  └───────────┬─────────────┘
          │                         │
          ▼                         │
┌────────────────────┐              │
│ Backend API REST   │              │
│ FastAPI + Pydantic │              │
│ /api/v1/*          │              │
└─────────┬──────────┘              │
          └───────────┬─────────────┘
                      ▼
┌─────────────────────────────────────────┐
│ Frontend Web (React + TS + Tailwind v4) │
│ - Cargar Datos + Historial ETL          │
│ - KPIs PEN/USD, Filtros y Recharts      │
│ - Tabla Paginada con Buscador           │
└─────────────────────────────────────────┘
```

---

## Estructura del Repositorio

```text
oracle-etl-dashboard/
├── .github/workflows/ci.yml        # CI automatizado (pytest + tsc/vite build)
├── .firebaserc.example             # Plantilla de proyecto GCP/Firebase
├── firebase-applet-config.example.json
├── firebase-blueprint.json         # Esquema de colecciones Firestore
├── firestore.rules                 # Reglas de seguridad least-privilege (auditadas)
├── package.json                    # Servidor Express de producción para Cloud Run
├── server.js                       # Entrypoint Node.js sirviendo frontend/dist
├── data/
│   └── oracle_cloud_export.csv     # Dataset simulado (20 filas crudas, 19 únicas)
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── run_etl.py                  # Ejecución CLI independiente del pipeline ETL
│   ├── app/
│   │   ├── main.py                 # FastAPI, CORS, lifespan y routers /api/v1
│   │   ├── api/                    # routes_health, routes_upload, routes_analytics
│   │   ├── db/                     # database.py (SQLite/PostgreSQL), models.py
│   │   ├── etl/                    # extractor, validator, transformer, loader, pipeline
│   │   ├── schemas/                # Contratos Pydantic v2
│   │   └── services/               # analytics_service.py (agregaciones SQL)
│   └── tests/
│       ├── test_etl.py             # Pruebas unitarias ETL (Fase 1)
│       └── test_api.py             # Pruebas de integración API (Fase 2)
├── frontend/
│   ├── .env.example                # Plantilla de variables VITE_API_* y VITE_FIREBASE_*
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── App.tsx
│       ├── types/api.ts
│       ├── services/               # apiClient.ts, etlService.ts, firebase.ts
│       └── components/             # Navbar, UploadPanel, EtlHistoryTable,
│                                   # FilterBar, KpiCards, ChartsSection, TransactionsTable
├── reporte_auditoria_fase_1.md
├── reporte_auditoria_fase_2.md
├── reporte_auditoria_fase_3.md
└── LICENSE
```

---

## Seguridad y Privacidad

Este repositorio **no incluye archivos privados, credenciales ni identificadores personales**:
- Están excluidos en `.gitignore`: `.env`, `.env.*`, `.firebaserc`, `firebase-applet-config.json`, bases de datos locales (`*.db`), certificados (`*.pem`, `*.key`), cuentas de servicio y `node_modules/`.
- Todas las configuraciones requeridas se documentan únicamente mediante plantillas seguras (`*.example`).
- Las reglas de Firestore ([`firestore.rules`](firestore.rules)) aplican aislamiento estricto por propietario autenticado (`ownerId == request.auth.uid`), validación de esquema y longitud de campos, y logs de auditoría en modo solo inserción (*append-only*).

---

## Guía Rápida de Ejecución

### 1. Backend Python (ETL + FastAPI)

```bash
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env

# Ejecutar pruebas automatizadas (14 pruebas: ETL + API)
pytest -v backend/tests/

# Ejecutar el pipeline ETL por CLI de forma aislada
python backend/run_etl.py data/oracle_cloud_export.csv

# Levantar el servidor API REST + Swagger UI (/docs)
uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000 --reload
```

### 2. Frontend Web (React + TypeScript + Tailwind CSS)

```bash
cd frontend
npm install
cp .env.example .env
# Completa las variables VITE_FIREBASE_* en frontend/.env con tus credenciales de Firebase

# Servidor de desarrollo
npm run dev

# Verificación de tipos y build de producción
npm run build
```

### 3. Despliegue en Google Cloud Run

```bash
# 1. Instalar dependencias del servidor estático y compilar el frontend
npm install
npm run build

# 2. Publicar reglas de seguridad de Firestore
gcloud alpha firebase security-rules release "cloud.firestore/<DATABASE_ID>" \
  --source=firestore.rules --project="<PROJECT_ID>" --quiet

# 3. Desplegar servicio en Cloud Run
gcloud alpha run deploy oracle-etl-dashboard \
  --project="<PROJECT_ID>" --source . --no-build \
  --base-image=nodejs22 --run-upload --region=us-east1 \
  --allow-unauthenticated --quiet
```

---

## Dataset de Prueba (`data/oracle_cloud_export.csv`)

El archivo incluido permite validar de extremo a extremo todas las reglas de negocio:
- **Filas crudas:** `20` → **Duplicados eliminados:** `1` (`OC-2026-0004`) → **Registros únicos:** `19`
- **Nulos normalizados a `"SIN_ASIGNAR"`:** `OC-2026-0006` (`CENTRO_COSTO`) y `OC-2026-0015` (`PROVEEDOR`)
- **Distribución por estado:** `APROBADO` (`13`), `PENDIENTE` (`3`), `EN_REVISION` (`2`), `ANULADO` (`1`)
- **Totales exactos por moneda:**
  - **PEN:** Neto `S/ 22,540.00` · IGV `S/ 4,057.20` · **Total `S/ 26,597.20`**
  - **USD:** Neto `$ 3,131.00` · IGV `$ 563.58` · **Total `$ 3,694.58`**

---

## Reportes de Auditoría por Fase

- [Fase 1 — Base de Datos y Pipeline ETL Desacoplado](reporte_auditoria_fase_1.md)
- [Fase 2 — Backend API REST (FastAPI) y Control de Versiones](reporte_auditoria_fase_2.md)
- [Fase 3 — Frontend Dashboard Web y Prueba End-to-End](reporte_auditoria_fase_3.md)

---

## Licencia

Distribuido bajo licencia **MIT**. Consulta [LICENSE](LICENSE) para más detalles.
