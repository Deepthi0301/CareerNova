from pydantic_settings import BaseSettings
from pydantic import ConfigDict
from typing import List
import os


class Settings(BaseSettings):
    model_config = ConfigDict(env_file=".env", extra="ignore")

    # Default to SQLite so the app works immediately without PostgreSQL.
    # To use PostgreSQL, set DATABASE_URL in backend/.env
    DATABASE_URL: str = "sqlite:///./careernova.db"
    SECRET_KEY: str = "careernova-super-secret-jwt-key-change-in-production-2026"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    APP_NAME: str = "CareerNova"
    DEBUG: bool = True
    UPLOAD_DIR: str = "uploads/resumes"
    MAX_UPLOAD_SIZE_MB: int = 10
    ALLOWED_EXTENSIONS: str = "pdf,docx"

    @property
    def allowed_ext_list(self) -> List[str]:
        return [e.strip().lower() for e in self.ALLOWED_EXTENSIONS.split(",")]


settings = Settings()

