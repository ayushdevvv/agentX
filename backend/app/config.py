from functools import lru_cache
import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    app_name: str = "AgentX Commerce API"
    api_prefix: str = "/api"
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./agentx.db")
    cors_origins: str = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    max_rounds: int = int(os.getenv("MAX_NEGOTIATION_ROUNDS", "10"))
    demo_mode: bool = os.getenv("DEMO_MODE", "true").lower() == "true"
    auto_create_schema: bool = os.getenv("AUTO_CREATE_SCHEMA", "true").lower() == "true"
    api_access_token: str | None = os.getenv("API_ACCESS_TOKEN") or None
    # Optional OpenAI-compatible model endpoint. Policy decisions never depend on an LLM.
    llm_base_url: str | None = os.getenv("LLM_BASE_URL")
    llm_api_key: str | None = os.getenv("LLM_API_KEY")
    llm_model: str = os.getenv("LLM_MODEL", "gpt-4o-mini")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
