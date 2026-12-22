"""Capa ETL desacoplada: Extractor, Validator, Transformer, Loader y Pipeline."""

from .extractor import extract_file
from .loader import load_transactions, record_etl_run
from .pipeline import EtlResult, run_etl_pipeline
from .transformer import transform_dataframe
from .validator import REQUIRED_COLUMNS, validate_dataframe

__all__ = [
    "extract_file",
    "REQUIRED_COLUMNS",
    "validate_dataframe",
    "transform_dataframe",
    "load_transactions",
    "record_etl_run",
    "EtlResult",
    "run_etl_pipeline",
]
