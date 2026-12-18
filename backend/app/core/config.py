from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "AI Smart Leave Approval & Student Risk Prediction API"
    app_env: str = "development"
    api_host: str = "127.0.0.1"
    api_port: int = 8000
    allowed_origins: str = "http://127.0.0.1:5173,http://localhost:5173"

    vite_supabase_url: str | None = None
    vite_supabase_publishable_key: str | None = None
    supabase_url: str | None = None
    supabase_publishable_key: str | None = None
    supabase_service_role_key: str | None = None
    supabase_storage_bucket: str = "leave-proofs"

    @property
    def effective_supabase_url(self) -> str | None:
        val = self.supabase_url or self.vite_supabase_url
        return val.strip() if val and val.strip() else None

    @property
    def effective_supabase_anon_key(self) -> str | None:
        val = self.supabase_publishable_key or self.vite_supabase_publishable_key
        return val.strip() if val and val.strip() else None

    @property
    def effective_service_role_key(self) -> str | None:
        val = self.supabase_service_role_key
        return val.strip() if val and val.strip() else None

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]


settings = Settings()
