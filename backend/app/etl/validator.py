"""Módulo Validator: validación de esquema y reglas mínimas del dataset crudo."""

from __future__ import annotations

import pandas as pd

REQUIRED_COLUMNS: tuple[str, ...] = (
    "ID_TRANSACCION",
    "FECHA_EMISION",
    "AREA",
    "CENTRO_COSTO",
    "PROVEEDOR",
    "DESCRIPCION",
    "ESTADO",
    "MONEDA",
    "MONTO_NETO",
    "IGV",
    "MONTO_TOTAL",
    "USUARIO_CREA",
)


def validate_dataframe(df: pd.DataFrame) -> None:
    """Valida que el DataFrame no esté vacío y contenga las 12 columnas obligatorias.

    Args:
        df: DataFrame crudo proveniente del Extractor.

    Raises:
        ValueError: Si el archivo está vacío o falta alguna columna obligatoria.
    """
    if df is None or df.empty:
        raise ValueError("El archivo no contiene registros para procesar.")

    normalized_headers = {str(col).strip().upper() for col in df.columns}
    missing_columns = [col for col in REQUIRED_COLUMNS if col not in normalized_headers]

    if missing_columns:
        missing_str = ", ".join(missing_columns)
        raise ValueError(
            f"Faltan columnas obligatorias en el archivo: {missing_str}"
        )
