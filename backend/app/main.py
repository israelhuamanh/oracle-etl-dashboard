"""Punto de entrada principal de la API REST (FastAPI)."""

from __future__ import annotations

import os
from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import analytics_router, health_router, upload_router
from app.db.database import init_db

DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
]


def _get_cors_origins() -> list[str]:
    """Obtiene la lista de orígenes CORS desde CORS_ORIGINS o usa los valores locales por defecto."""
    raw = os.getenv("CORS_ORIGINS")
    if not raw:
        return DEFAULT_CORS_ORIGINS
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return origins or DEFAULT_CORS_ORIGINS


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    """Inicializa el esquema de base de datos al arrancar la aplicación."""
    init_db()
    yield


app = FastAPI(
    title="Oracle Cloud ETL & Analytics API",
    description=(
        "API REST desacoplada para ingesta auditable de exportaciones de Oracle Cloud "
        "y consulta de KPIs financieros separados por moneda."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_V1_PREFIX = "/api/v1"
app.include_router(health_router, prefix=API_V1_PREFIX)
app.include_router(upload_router, prefix=API_V1_PREFIX)
app.include_router(analytics_router, prefix=API_V1_PREFIX)
