from __future__ import annotations
import base64
import hashlib
import hmac
import os
from datetime import datetime, timedelta, timezone
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
import jwt
from .config import settings
from .database import get_db
from .models import User

PASSWORD_N = 2**15
PASSWORD_R = 8
PASSWORD_P = 1
PASSWORD_DKLEN = 64
PASSWORD_MAXMEM = 64 * 1024 * 1024


def hash_password(password: str) -> str:
    if len(password) < 10 or len(password) > 128:
        raise ValueError("Password must contain between 10 and 128 characters.")
    salt = os.urandom(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=PASSWORD_N, r=PASSWORD_R, p=PASSWORD_P, dklen=PASSWORD_DKLEN, maxmem=PASSWORD_MAXMEM)
    return f"scrypt${PASSWORD_N}${PASSWORD_R}${PASSWORD_P}${base64.urlsafe_b64encode(salt).decode()}${base64.urlsafe_b64encode(digest).decode()}"


_DUMMY_PASSWORD_HASH = hash_password("agentx-invalid-account-timing-protection")


def verify_password(password: str, encoded: str) -> bool:
    try:
        scheme, n, r, p, salt_b64, digest_b64 = encoded.split("$", 5)
        if scheme != "scrypt":
            return False
        salt = base64.urlsafe_b64decode(salt_b64.encode())
        expected = base64.urlsafe_b64decode(digest_b64.encode())
        actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=int(n), r=int(r), p=int(p), dklen=len(expected), maxmem=PASSWORD_MAXMEM)
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


def create_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "iss": settings.jwt_issuer,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_minutes),
        "type": "access",
        "ver": int(getattr(user, "session_version", 0) or 0),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm="HS256")


def decode_access_token_claims(token: str) -> tuple[int, int]:
    try:
        payload = jwt.decode(
            token, settings.jwt_secret_key, algorithms=["HS256"], issuer=settings.jwt_issuer,
            options={"require": ["exp", "iat", "sub", "iss"]},
        )
        if payload.get("type") != "access":
            raise ValueError("Wrong token type")
        user_id = int(payload["sub"])
        token_version = int(payload.get("ver", 0))
        if user_id < 1 or token_version < 0:
            raise ValueError("Invalid token claims")
        return user_id, token_version
    except (jwt.PyJWTError, ValueError, TypeError, KeyError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired. Sign in again.")


def decode_access_token(token: str) -> int:
    return decode_access_token_claims(token)[0]


def set_session_cookie(response, token: str) -> None:
    response.set_cookie(
        key=settings.auth_cookie_name,
        value=token,
        max_age=settings.access_token_minutes * 60,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
    )


def clear_session_cookie(response) -> None:
    response.delete_cookie(key=settings.auth_cookie_name, path="/", httponly=True,
                           secure=settings.cookie_secure, samesite=settings.cookie_samesite)


def current_user_id(request: Request) -> int:
    user_id = getattr(request.state, "user_id", None)
    if not user_id:
        raise HTTPException(status_code=401, detail="Create an account or sign in to access this workspace.")
    return int(user_id)


def current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = request.cookies.get(settings.auth_cookie_name)
    if not token:
        auth_header = request.headers.get("authorization", "")
        token = auth_header[7:] if auth_header.lower().startswith("bearer ") else ""
    if not token:
        raise HTTPException(status_code=401, detail="Not signed in.")
    user_id, token_version = decode_access_token_claims(token)
    user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
    if not user or user.session_version != token_version:
        raise HTTPException(status_code=401, detail="Account is unavailable.")
    return user


def resolve_request_user(request: Request, db: Session) -> User | None:
    token = request.cookies.get(settings.auth_cookie_name)
    if not token:
        auth_header = request.headers.get("authorization", "")
        token = auth_header[7:] if auth_header.lower().startswith("bearer ") else ""
    if not token:
        return None
    user_id, token_version = decode_access_token_claims(token)
    user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
    return user if user and user.session_version == token_version else None
