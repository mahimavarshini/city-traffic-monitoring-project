from pathlib import Path
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Application configuration loaded from environment variables or .env."""

    app_name: str = "City Traffic Monitoring System"
    app_env: str = "development"
    app_secret: str = "vjd-city-traffic-secret-key-2026"
    authority_passcode: str = "VJD-AUTH-2026"
    supabase_url: str = ""
    supabase_key: str = ""
    gemini_api_key: str = ""
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    sqlite_path: str = str(BASE_DIR / "data" / "traffic_local.db")

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url.strip() and self.supabase_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
