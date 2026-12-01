"""Logging: everything goes to backend/logs/<date>.log, warnings+ also go to the console."""
import logging
from datetime import datetime

from app.config import settings

_configured = False


def get_logger(name: str = __name__) -> logging.Logger:
    global _configured
    if not _configured:
        settings.LOG_DIR.mkdir(parents=True, exist_ok=True)
        log_file = settings.LOG_DIR / f"{datetime.now():%Y-%m-%d}.log"

        fmt = logging.Formatter(
            "[%(asctime)s] %(name)s %(levelname)s:%(lineno)d - %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        )
        file_handler = logging.FileHandler(log_file, encoding="utf-8")
        file_handler.setLevel(logging.INFO)
        file_handler.setFormatter(fmt)

        console = logging.StreamHandler()
        console.setLevel(logging.WARNING)
        console.setFormatter(fmt)

        root = logging.getLogger("marketanalyserai")
        root.setLevel(logging.INFO)
        root.addHandler(file_handler)
        root.addHandler(console)
        _configured = True

    return logging.getLogger(f"marketanalyserai.{name}")
