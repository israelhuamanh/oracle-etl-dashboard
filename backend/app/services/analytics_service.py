"""Consultas SQL agregadas para KPIs, transacciones paginadas e historial ETL."""

from __future__ import annotations

import math
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Optional

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.db.models import EtlRun, Transaccion
from app.schemas.analytics import (
    AreaSummaryItem,
    AvailableFilters,
    CurrencyTotalItem,
    EstadoCountItem,
    KpisResponse,
    MonthSummaryItem,
    PaginatedTransaccionesResponse,
    TransaccionItem,
)
from app.schemas.upload import EtlRunItem


def _round2(value: Any) -> float:
    """Redondea montos numéricos a 2 decimales exactos usando Decimal."""
    if value is None:
        return 0.0
    dec = Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return float(dec)


def _month_expr(session: Session):
    """Expresión SQL portable para extraer YYYY-MM en SQLite y PostgreSQL."""
    dialect_name = session.get_bind().dialect.name
    if dialect_name == "postgresql":
        return func.to_char(Transaccion.fecha_emision, "YYYY-MM")
    return func.strftime("%Y-%m", Transaccion.fecha_emision)


def _build_conditions(
    session: Session,
    *,
    area: Optional[str] = None,
    estado: Optional[str] = None,
    moneda: Optional[str] = None,
    mes: Optional[str] = None,
    search: Optional[str] = None,
) -> list[Any]:
    """Construye la lista de predicados SQLAlchemy para los filtros opcionales."""
    conditions: list[Any] = []
    if area:
        conditions.append(Transaccion.area == area)
    if estado:
        conditions.append(Transaccion.estado == estado)
    if moneda:
        conditions.append(Transaccion.moneda == moneda)
    if mes:
        conditions.append(_month_expr(session) == mes)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        conditions.append(
            or_(
                Transaccion.id_transaccion.ilike(pattern),
                Transaccion.proveedor.ilike(pattern),
                Transaccion.descripcion.ilike(pattern),
            )
        )
    return conditions


def _get_available_filters(session: Session) -> AvailableFilters:
    """Obtiene valores únicos ordenados desde la BD para poblar los dropdowns del frontend."""
    month_col = _month_expr(session)

    areas = list(
        session.scalars(select(Transaccion.area).distinct().order_by(Transaccion.area.asc())).all()
    )
    estados = list(
        session.scalars(
            select(Transaccion.estado).distinct().order_by(Transaccion.estado.asc())
        ).all()
    )
    monedas = list(
        session.scalars(
            select(Transaccion.moneda).distinct().order_by(Transaccion.moneda.asc())
        ).all()
    )
    meses = [
        m
        for m in session.scalars(select(month_col).distinct().order_by(month_col.asc())).all()
        if m is not None
    ]

    return AvailableFilters(
        areas=areas,
        estados=estados,
        monedas=monedas,
        meses=meses,
    )


def get_kpis(
    session: Session,
    *,
    area: Optional[str] = None,
    estado: Optional[str] = None,
    moneda: Optional[str] = None,
    mes: Optional[str] = None,
) -> KpisResponse:
    """Calcula KPIs ejecutivos mediante consultas SQL agregadas separando siempre por moneda."""
    conditions = _build_conditions(
        session,
        area=area,
        estado=estado,
        moneda=moneda,
        mes=mes,
    )
    month_col = _month_expr(session)

    # 1. Total de transacciones
    total_transacciones = (
        session.scalar(select(func.count(Transaccion.id_transaccion)).where(*conditions)) or 0
    )

    # 2. Totales por moneda (regla financiera: nunca mezclar PEN y USD)
    currency_rows = session.execute(
        select(
            Transaccion.moneda,
            func.count(Transaccion.id_transaccion),
            func.sum(Transaccion.monto_neto),
            func.sum(Transaccion.igv),
            func.sum(Transaccion.monto_total),
        )
        .where(*conditions)
        .group_by(Transaccion.moneda)
        .order_by(Transaccion.moneda.asc())
    ).all()
    totales_por_moneda = [
        CurrencyTotalItem(
            moneda=row[0],
            cantidad=int(row[1]),
            monto_neto=_round2(row[2]),
            igv=_round2(row[3]),
            monto_total=_round2(row[4]),
        )
        for row in currency_rows
    ]

    # 3. Distribución por estado
    estado_rows = session.execute(
        select(
            Transaccion.estado,
            func.count(Transaccion.id_transaccion).label("cantidad"),
        )
        .where(*conditions)
        .group_by(Transaccion.estado)
        .order_by(func.count(Transaccion.id_transaccion).desc(), Transaccion.estado.asc())
    ).all()
    por_estado = [
        EstadoCountItem(estado=row[0], cantidad=int(row[1]))
        for row in estado_rows
    ]

    # 4. Resumen por área y moneda
    area_rows = session.execute(
        select(
            Transaccion.area,
            Transaccion.moneda,
            func.count(Transaccion.id_transaccion),
            func.sum(Transaccion.monto_total),
        )
        .where(*conditions)
        .group_by(Transaccion.area, Transaccion.moneda)
        .order_by(Transaccion.area.asc(), Transaccion.moneda.asc())
    ).all()
    por_area = [
        AreaSummaryItem(
            area=row[0],
            moneda=row[1],
            cantidad=int(row[2]),
            monto_total=_round2(row[3]),
        )
        for row in area_rows
    ]

    # 5. Serie cronológica por mes (YYYY-MM) y moneda
    month_rows = session.execute(
        select(
            month_col.label("mes"),
            Transaccion.moneda,
            func.count(Transaccion.id_transaccion),
            func.sum(Transaccion.monto_total),
        )
        .where(*conditions)
        .group_by(month_col, Transaccion.moneda)
        .order_by(month_col.asc(), Transaccion.moneda.asc())
    ).all()
    por_mes = [
        MonthSummaryItem(
            mes=row[0],
            moneda=row[1],
            cantidad=int(row[2]),
            monto_total=_round2(row[3]),
        )
        for row in month_rows
        if row[0] is not None
    ]

    # 6. Filtros disponibles en BD
    filtros_disponibles = _get_available_filters(session)

    return KpisResponse(
        total_transacciones=int(total_transacciones),
        totales_por_moneda=totales_por_moneda,
        por_estado=por_estado,
        por_area=por_area,
        por_mes=por_mes,
        filtros_disponibles=filtros_disponibles,
    )


def get_transacciones(
    session: Session,
    *,
    area: Optional[str] = None,
    estado: Optional[str] = None,
    moneda: Optional[str] = None,
    mes: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedTransaccionesResponse:
    """Devuelve transacciones filtradas y paginadas ordenadas por fecha_emision descendente."""
    conditions = _build_conditions(
        session,
        area=area,
        estado=estado,
        moneda=moneda,
        mes=mes,
        search=search,
    )

    total = (
        session.scalar(select(func.count(Transaccion.id_transaccion)).where(*conditions)) or 0
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    offset = (page - 1) * page_size

    rows = session.scalars(
        select(Transaccion)
        .where(*conditions)
        .order_by(Transaccion.fecha_emision.desc(), Transaccion.id_transaccion.desc())
        .limit(page_size)
        .offset(offset)
    ).all()

    items = [
        TransaccionItem(
            id_transaccion=tx.id_transaccion,
            fecha_emision=tx.fecha_emision,
            area=tx.area,
            centro_costo=tx.centro_costo,
            proveedor=tx.proveedor,
            descripcion=tx.descripcion,
            estado=tx.estado,
            moneda=tx.moneda,
            monto_neto=_round2(tx.monto_neto),
            igv=_round2(tx.igv),
            monto_total=_round2(tx.monto_total),
            usuario_crea=tx.usuario_crea,
        )
        for tx in rows
    ]

    return PaginatedTransaccionesResponse(
        total=int(total),
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        items=items,
    )


def get_etl_runs(session: Session, *, limit: int = 20) -> list[EtlRunItem]:
    """Devuelve el historial de ejecuciones ETL ordenado por fecha_ejecucion descendente."""
    rows = session.scalars(
        select(EtlRun)
        .order_by(EtlRun.fecha_ejecucion.desc(), EtlRun.id.desc())
        .limit(limit)
    ).all()
    return [EtlRunItem.model_validate(row) for row in rows]
