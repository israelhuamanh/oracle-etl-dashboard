"""Módulo Transformer: limpieza, normalización y deduplicación de registros."""

from __future__ import annotations

from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Tuple

import pandas as pd

DEFAULT_MISSING_VALUE = "SIN_ASIGNAR"

STRING_COLUMNS: tuple[str, ...] = (
    "id_transaccion",
    "area",
    "centro_costo",
    "proveedor",
    "descripcion",
    "estado",
    "moneda",
    "usuario_crea",
)

FILL_MISSING_COLUMNS: tuple[str, ...] = (
    "centro_costo",
    "proveedor",
)

NUMERIC_COLUMNS: tuple[str, ...] = (
    "monto_neto",
    "igv",
    "monto_total",
)


def _clean_string_value(value: object) -> object:
    """Recorta espacios en strings y convierte cadenas vacías o nulos a None."""
    if value is None or pd.isna(value):
        return None
    cleaned = str(value).strip()
    return cleaned if cleaned else None


def _to_decimal_2(value: object, column_name: str) -> Decimal:
    """Convierte un valor numérico a Decimal con 2 decimales exactos."""
    if value is None or pd.isna(value):
        raise ValueError(f"Valor numérico nulo en la columna '{column_name}'.")
    try:
        dec = Decimal(str(value).strip())
    except InvalidOperation as exc:
        raise ValueError(
            f"Valor numérico inválido '{value}' en la columna '{column_name}'."
        ) from exc
    return dec.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def transform_dataframe(df: pd.DataFrame) -> Tuple[pd.DataFrame, int]:
    """Normaliza, limpia y deduplica un DataFrame validado.

    Reglas aplicadas:
    - Encabezados normalizados a snake_case minúsculas.
    - Espacios sobrantes eliminados en columnas de texto.
    - `fecha_emision` convertida a `datetime`.
    - Nulos/vacíos en `centro_costo` y `proveedor` reemplazados por `"SIN_ASIGNAR"`.
    - Montos convertidos a `Decimal` de 2 decimales.
    - Deduplicación por `id_transaccion` conservando la primera ocurrencia.

    Returns:
        Tupla `(df_limpio, duplicados_eliminados)`.
    """
    transformed = df.copy()

    # 1. Normalizar nombres de columnas a snake_case minúsculas
    transformed.columns = [
        str(col).strip().lower().replace(" ", "_") for col in transformed.columns
    ]

    # 2. Limpiar espacios extra en columnas de texto
    for col in STRING_COLUMNS:
        if col in transformed.columns:
            transformed[col] = transformed[col].map(_clean_string_value)

    # 3. Reemplazar nulos/vacíos en centro_costo y proveedor por "SIN_ASIGNAR"
    for col in FILL_MISSING_COLUMNS:
        if col in transformed.columns:
            transformed[col] = transformed[col].map(
                lambda v: DEFAULT_MISSING_VALUE if (v is None or pd.isna(v)) else v
            )

    # 4. Verificar que id_transaccion no tenga nulos
    if transformed["id_transaccion"].isna().any():
        raise ValueError("Se encontraron filas con 'id_transaccion' vacío o nulo.")

    # 5. Convertir fecha_emision a datetime
    try:
        transformed["fecha_emision"] = pd.to_datetime(
            transformed["fecha_emision"],
            errors="raise",
        )
    except Exception as exc:
        raise ValueError(f"Error al convertir 'fecha_emision' a datetime: {exc}") from exc

    # 6. Convertir columnas monetarias a Decimal(12, 2)
    for col in NUMERIC_COLUMNS:
        transformed[col] = transformed[col].map(lambda v, c=col: _to_decimal_2(v, c))

    # 7. Eliminar duplicados por id_transaccion conservando la primera ocurrencia
    before_count = len(transformed)
    transformed = transformed.drop_duplicates(subset=["id_transaccion"], keep="first").reset_index(
        drop=True
    )
    duplicados_eliminados = before_count - len(transformed)

    return transformed, duplicados_eliminados
