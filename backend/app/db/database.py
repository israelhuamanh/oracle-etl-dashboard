"""Configuración de conexión SQLAlchemy 2.x compatible con SQLite y PostgreSQL."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Generator, Optional

from dotenv import load_dotenv
from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

DEFAULT_DATABASE_URL = "sqlite:///./oracle_datamart.db"

# Cargar variables de entorno desde backend/.env o desde el directorio actual si existen
_BACKEND_ENV = Path(__file__).resolve().parents[2] / ".env"
if _BACKEND_ENV.exists():
    load_dotenv(_BACKEND_ENV)
else:
    load_dotenv()


class Base(DeclarativeBase):
    """Clase base declarativa de SQLAlchemy 2.x."""


def get_database_url(database_url: Optional[str] = None) -> str:
    """Obtiene la URL de conexión priorizando el parámetro explícito y luego DATABASE_URL."""
    return database_url or os.getenv("DATABASE_URL") or DEFAULT_DATABASE_URL


def create_db_engine(database_url: Optional[str] = None) -> Engine:
    """Crea un Engine de SQLAlchemy configurado según el motor (SQLite o PostgreSQL)."""
    url = get_database_url(database_url)
    if url.startswith("sqlite"):
        return create_engine(
            url,
            connect_args={"check_same_thread": False},
            future=True,
        )
    return create_engine(
        url,
        pool_pre_ping=True,
        future=True,
    )


def create_session_factory(db_engine: Engine) -> sessionmaker[Session]:
    """Crea una fábrica de sesiones asociada al Engine recibido."""
    return sessionmaker(
        bind=db_engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
        future=True,
    )


engine: Engine = create_db_engine()
SessionLocal: sessionmaker[Session] = create_session_factory(engine)


def init_db(db_engine: Optional[Engine] = None) -> None:
    """Crea todas las tablas declaradas en Base.metadata si aún no existen."""
    # Importar modelos para asegurar su registro en Base.metadata
    from . import models  # noqa: F401

    target_engine = db_engine or engine
    Base.metadata.create_all(bind=target_engine)


def get_db() -> Generator[Session, None, None]:
    """Dependencia de FastAPI que provee una sesión de BD y la cierra al finalizar."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
