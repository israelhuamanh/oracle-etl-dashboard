"""CLI independiente para ejecutar el pipeline ETL de Oracle Cloud."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

# Garantizar que `backend/` esté en sys.path sin importar el directorio desde el que se invoque
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.etl.pipeline import run_etl_pipeline  # noqa: E402


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Ejecuta el pipeline ETL desacoplado para exportaciones de Oracle Cloud."
    )
    parser.add_argument(
        "file_path",
        help="Ruta al archivo CSV o XLSX exportado desde Oracle Cloud.",
    )
    parser.add_argument(
        "--skiprows",
        type=int,
        default=None,
        help="Cantidad opcional de filas iniciales a omitir al leer el archivo.",
    )
    parser.add_argument(
        "--database-url",
        type=str,
        default=None,
        help="Sobrescribe DATABASE_URL para esta ejecución.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        result = run_etl_pipeline(
            args.file_path,
            skiprows=args.skiprows,
            database_url=args.database_url,
        )
    except Exception as exc:
        print(f"[ETL ERROR] {exc}", file=sys.stderr)
        return 1

    print("=== Ejecución ETL Completada ===")
    print(f"Run ID               : {result.run_id}")
    print(f"Archivo              : {result.nombre_archivo}")
    print(f"Estado               : {result.estado}")
    print(f"Filas leídas         : {result.filas_leidas}")
    print(f"Duplicados eliminados: {result.duplicados_eliminados}")
    print(f"Filas cargadas       : {result.filas_cargadas}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
