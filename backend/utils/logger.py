"""
logger.py — Centralized logging for Jarvies 2.0
Uses loguru for rich, colored, structured logging.
"""

import sys
from pathlib import Path
from loguru import logger

def setup_logger(log_level: str = "INFO", log_path: Path = None):
    logger.remove()  # Remove default handler

    # Console handler — rich colored output
    logger.add(
        sys.stdout,
        level=log_level,
        colorize=True,
        format=(
            "<green>{time:HH:mm:ss}</green> | "
            "<level>{level: <8}</level> | "
            "<cyan>{name}</cyan>:<cyan>{line}</cyan> — "
            "<level>{message}</level>"
        ),
    )

    # File handler — full details
    if log_path:
        log_path.parent.mkdir(parents=True, exist_ok=True)
        logger.add(
            str(log_path),
            level="DEBUG",
            rotation="10 MB",
            retention="7 days",
            compression="zip",
            format="{time:YYYY-MM-DD HH:mm:ss} | {level} | {name}:{line} — {message}",
        )

    return logger


# Import config here to avoid circular import
try:
    from config import settings
    log = setup_logger(settings.LOG_LEVEL, settings.LOG_PATH)
except Exception:
    log = setup_logger()
