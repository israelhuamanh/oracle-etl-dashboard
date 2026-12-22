"""Modelos ORM del Data Mart: transacciones y etl_runs."""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy import DateTime, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base


def _utc_now_naive() -> datetime:
    """Devuelve la fecha/hora actual en UTC sin tzinfo (compatible con SQLite y PostgreSQL)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Transaccion(Base):
    """Registro consolidado de una transacción exportada desde Oracle Cloud."""

    __tablename__ = "transacciones"

    id_transaccion: Mapped[str] = mapped_column(String(64), primary_key=True)
    fecha_emision: Mapped[datetime] = mapped_column(DateTime, nullable=False, index=True)
    area: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    centro_costo: Mapped[str] = mapped_column(String(100), nullable=False)
    proveedor: Mapped[str] = mapped_column(String(255), nullable=False)
    descripcion: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    estado: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    moneda: Mapped[str] = mapped_column(String(10), nullable=False, index=True)
    monto_neto: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    igv: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    monto_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    usuario_crea: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    def __repr__(self) -> str:
        return (
            f"Transaccion(id_transaccion={self.id_transaccion!r}, "
            f"estado={self.estado!r}, moneda={self.moneda!r}, monto_total={self.monto_total})"
        )


class EtlRun(Base):
    """Registro de auditoría y trazabilidad de cada ejecución del pipeline ETL."""

    __tablename__ = "etl_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    nombre_archivo: Mapped[str] = mapped_column(String(255), nullable=False)
    fecha_ejecucion: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        default=_utc_now_naive,
    )
    filas_leidas: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    filas_cargadas: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    duplicados_eliminados: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    estado: Mapped[str] = mapped_column(String(20), nullable=False)
    detalle_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    def __repr__(self) -> str:
        return (
            f"EtlRun(id={self.id!r}, nombre_archivo={self.nombre_archivo!r}, "
            f"estado={self.estado!r}, filas_cargadas={self.filas_cargadas!r})"
        )
