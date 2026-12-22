"""Módulo Extractor: lectura de archivos CSV y Excel exportados desde Oracle Cloud."""

from __future__ import annotations

from pathlib import Path
from typing import Optional, Union

import pandas as pd

SUPPORTED_EXTENSIONS = {".csv", ".xlsx", ".xls"}


def extract_file(
    file_path: Union[str, Path],
    skiprows: Optional[int] = None,
) -> pd.DataFrame:
    """Lee un archivo .csv (utf-8-sig) o .xlsx/.xls y retorna un DataFrame crudo.

    Args:
        file_path: Ruta al archivo fuente.
        skiprows: Número opcional de filas iniciales a omitir.

    Returns:
        DataFrame de pandas con los datos extraídos sin transformar.

    Raises:
        FileNotFoundError: Si el archivo no existe.
        ValueError: Si la extensión no está soportada o el archivo está vacío/corrupto.
    """
    path = Path(file_path)
    if not path.exists() or not path.is_file():
        raise FileNotFoundError(f"No se encontró el archivo de entrada: {path}")

    extension = path.suffix.lower()
    if extension not in SUPPORTED_EXTENSIONS:
        supported = ", ".join(sorted(SUPPORTED_EXTENSIONS))
        raise ValueError(
            f"Formato de archivo no soportado '{extension}'. Formatos permitidos: {supported}"
        )

    try:
        if extension == ".csv":
            df = pd.read_csv(
                path,
                encoding="utf-8-sig",
                sep=",",
                skiprows=skiprows,
            )
        else:
            df = pd.read_excel(
                path,
                skiprows=skiprows,
                engine="openpyxl",
            )
    except pd.errors.EmptyDataError as exc:
        raise ValueError(f"El archivo '{path.name}' está vacío y no tiene encabezados.") from exc
    except Exception as exc:
        raise ValueError(f"Error al leer el archivo '{path.name}': {exc}") from exc

    return df
