import logging
from functools import lru_cache

from app.config import get_settings
from app.dao.base import TrafficDAO
from app.dao.sqlite_dao import SQLiteTrafficDAO
from app.dao.supabase_dao import SupabaseTrafficDAO

logger = logging.getLogger(__name__)


@lru_cache
def get_dao() -> TrafficDAO:
    """Return Supabase DAO when configured and reachable; otherwise SQLite local DAO."""
    settings = get_settings()
    if settings.supabase_configured:
        try:
            dao = SupabaseTrafficDAO(settings.supabase_url, settings.supabase_key)
            dao.list_zones()
            logger.info("Connected to Supabase PostgreSQL database.")
            return dao
        except Exception as exc:
            logger.warning("Supabase connection failed (%s). Falling back to SQLite local mode.", exc)
    return SQLiteTrafficDAO(settings.sqlite_path)
