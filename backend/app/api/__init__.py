"""Routers HTTP de la capa API REST (FastAPI)."""

from .routes_analytics import router as analytics_router
from .routes_health import router as health_router
from .routes_upload import router as upload_router

__all__ = [
    "health_router",
    "upload_router",
    "analytics_router",
]
