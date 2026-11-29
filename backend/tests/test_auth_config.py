from __future__ import annotations

import pytest

from app.auth import hash_password, verify_password
from app.config import settings


def test_scrypt_password_hash_round_trip():
    encoded = hash_password("StrongPassword123!")
    assert encoded.startswith("scrypt$")
    assert verify_password("StrongPassword123!", encoded)
    assert not verify_password("WrongPassword123!", encoded)


def test_production_rejects_repository_placeholder_secret(monkeypatch):
    monkeypatch.setattr(settings, "environment", "production")
    monkeypatch.setattr(settings, "jwt_secret_key", "local-only-secret-change-before-deploying-7d4f91c2a6b8e3f5")
    monkeypatch.setattr(settings, "database_url", "postgresql+psycopg://user:pass@localhost/db")
    monkeypatch.setattr(settings, "auto_create_schema", False)
    monkeypatch.setattr(settings, "groq_api_key", "gsk-configured")
    monkeypatch.setattr(settings, "cookie_secure", True)
    monkeypatch.setattr(settings, "groq_base_url", "https://api.groq.com/openai/v1")
    monkeypatch.setattr(settings, "cors_origins", "")
    with pytest.raises(RuntimeError, match="JWT_SECRET_KEY"):
        settings.validate()


def test_production_accepts_generated_secret_with_required_services(monkeypatch):
    monkeypatch.setattr(settings, "environment", "production")
    monkeypatch.setattr(settings, "jwt_secret_key", "a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0")
    monkeypatch.setattr(settings, "database_url", "postgresql+psycopg://user:pass@db.internal:5432/agentx")
    monkeypatch.setattr(settings, "auto_create_schema", False)
    monkeypatch.setattr(settings, "groq_api_key", "gsk-configured")
    monkeypatch.setattr(settings, "cookie_secure", True)
    monkeypatch.setattr(settings, "groq_base_url", "https://api.groq.com/openai/v1")
    monkeypatch.setattr(settings, "cors_origins", "")
    settings.validate()
