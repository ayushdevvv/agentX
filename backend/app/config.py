from __future__ import annotations

import os
from functools import lru_cache
from urllib.parse import urlparse

from dotenv import load_dotenv

load_dotenv()


def _bool(name: str, default: bool = False) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


def _database_url() -> str:
    value = os.getenv("DATABASE_URL", "sqlite:///./agentx.db").strip()
    if value.startswith("postgres://"):
        return "postgresql+psycopg://" + value[len("postgres://"):]
    if value.startswith("postgresql://"):
        return "postgresql+psycopg://" + value[len("postgresql://"):]
    return value


class Settings:
    app_name = os.getenv("APP_NAME", "AgentX Commerce")
    environment = os.getenv("ENVIRONMENT", "development").strip().lower()
    database_url = _database_url()
    cors_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    max_rounds = int(os.getenv("MAX_NEGOTIATION_ROUNDS", "10"))
    auto_create_schema = _bool("AUTO_CREATE_SCHEMA", False)

    jwt_secret_key = os.getenv("JWT_SECRET_KEY", "development-only-change-this-secret-before-deploying")
    jwt_issuer = os.getenv("JWT_ISSUER", "agentx-commerce")
    access_token_minutes = int(os.getenv("ACCESS_TOKEN_MINUTES", "720"))
    cookie_secure = _bool("COOKIE_SECURE", False)
    cookie_samesite = os.getenv("COOKIE_SAMESITE", "lax").strip().lower()
    auth_cookie_name = os.getenv("AUTH_COOKIE_NAME", "agentx_session")
    auth_login_attempts = int(os.getenv("AUTH_LOGIN_ATTEMPTS", "8"))
    auth_window_minutes = int(os.getenv("AUTH_WINDOW_MINUTES", "15"))

    groq_api_key = os.getenv("GROQ_API_KEY", "").strip()
    groq_base_url = os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1").rstrip("/")
    groq_model = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip()
    groq_reasoning_effort = os.getenv("GROQ_REASONING_EFFORT", "low").strip().lower()
    groq_timeout_seconds = float(os.getenv("GROQ_TIMEOUT_SECONDS", "18"))
    groq_max_retries = int(os.getenv("GROQ_MAX_RETRIES", "1"))
    groq_user_requests_per_hour = int(os.getenv("GROQ_USER_REQUESTS_PER_HOUR", "120"))

    @property
    def groq_enabled(self) -> bool:
        return bool(self.groq_api_key)

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip().rstrip("/") for origin in self.cors_origins.split(",") if origin.strip()]

    def validate(self) -> None:
        if self.environment not in {"development", "test", "production"}:
            raise RuntimeError("ENVIRONMENT must be development, test or production.")
        if self.cookie_samesite not in {"lax", "strict", "none"}:
            raise RuntimeError("COOKIE_SAMESITE must be lax, strict or none.")
        if self.cookie_samesite == "none" and not self.cookie_secure:
            raise RuntimeError("COOKIE_SECURE must be true when COOKIE_SAMESITE=none.")
        if not 1 <= self.max_rounds <= 10:
            raise RuntimeError("MAX_NEGOTIATION_ROUNDS must be between 1 and 10.")
        if not 15 <= self.access_token_minutes <= 1440:
            raise RuntimeError("ACCESS_TOKEN_MINUTES must be between 15 and 1440.")
        if not 1 <= self.auth_login_attempts <= 30 or not 1 <= self.auth_window_minutes <= 120:
            raise RuntimeError("Authentication throttling settings are outside safe bounds.")
        if self.groq_reasoning_effort not in {"low", "medium", "high"}:
            raise RuntimeError("GROQ_REASONING_EFFORT must be low, medium or high.")
        if self.groq_timeout_seconds < 3 or self.groq_timeout_seconds > 60:
            raise RuntimeError("GROQ_TIMEOUT_SECONDS must be between 3 and 60.")
        if self.groq_max_retries < 0 or self.groq_max_retries > 3:
            raise RuntimeError("GROQ_MAX_RETRIES must be between 0 and 3.")
        if not 1 <= self.groq_user_requests_per_hour <= 10000:
            raise RuntimeError("GROQ_USER_REQUESTS_PER_HOUR must be between 1 and 10000.")
        if any(origin == "*" for origin in self.cors_origin_list):
            raise RuntimeError("CORS_ORIGINS cannot contain '*': credentialed sessions require explicit origins.")
        for origin in self.cors_origin_list:
            parsed = urlparse(origin)
            if parsed.scheme not in {"http", "https"} or not parsed.netloc:
                raise RuntimeError(f"Invalid CORS origin: {origin}")

        if self.environment == "production":
            if any(urlparse(origin).hostname in {"localhost", "127.0.0.1"} for origin in self.cors_origin_list):
                raise RuntimeError("Set CORS_ORIGINS to your real HTTPS application origin(s), or leave it empty for same-origin hosting.")
            if any(urlparse(origin).scheme != "https" for origin in self.cors_origin_list):
                raise RuntimeError("Production CORS origins must use HTTPS.")
            placeholder_secret = any(token in self.jwt_secret_key.lower() for token in (
                "development", "local-only", "before-deploy", "replace", "change-me", "changeme", "example-secret"
            ))
            if len(self.jwt_secret_key) < 32 or placeholder_secret:
                raise RuntimeError("Set JWT_SECRET_KEY to a newly generated random secret of at least 32 characters in production.")
            if self.auto_create_schema:
                raise RuntimeError("AUTO_CREATE_SCHEMA must be false in production. Run Alembic migrations before Uvicorn.")
            if not self.database_url.startswith("postgresql+psycopg://"):
                raise RuntimeError("Production requires PostgreSQL. Configure DATABASE_URL with the Render PostgreSQL connection string.")
            if not self.groq_api_key:
                raise RuntimeError("Set GROQ_API_KEY in the production environment to enable Groq GPT-OSS 120B.")
            if not self.cookie_secure:
                raise RuntimeError("Set COOKIE_SECURE=true for production HTTPS session cookies.")
            if not self.groq_base_url.startswith("https://"):
                raise RuntimeError("GROQ_BASE_URL must use HTTPS in production.")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
