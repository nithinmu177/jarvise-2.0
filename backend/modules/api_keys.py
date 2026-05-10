"""
api_keys.py - Custom API key system for merged Jarvies backend.
"""

import hashlib
import secrets
import time
import uuid
from dataclasses import dataclass, asdict
from datetime import datetime, timedelta
from typing import Optional

from fastapi import Header, HTTPException
from config import settings


@dataclass
class ApiKeyRecord:
    id: str
    label: str
    role: str
    key_hash: str
    created_at: str
    expires_at: Optional[str]
    revoked: bool


_KEYS: dict[str, ApiKeyRecord] = {}
_RATE_BUCKETS: dict[str, dict] = {}


def _hash_key(api_key: str) -> str:
    return hashlib.sha256(api_key.encode("utf-8")).hexdigest()


def generate_api_key() -> str:
    return f"jarvis_{secrets.token_hex(32)}"


def _role_limit(role: str) -> int:
    return {
        "master": settings.API_RATE_LIMIT_MASTER,
        "device": settings.API_RATE_LIMIT_DEVICE,
        "guest": settings.API_RATE_LIMIT_GUEST,
    }.get(role, settings.API_RATE_LIMIT_GUEST)


def create_api_key(label: str, role: str = "guest", expires_in_days: Optional[int] = None, raw_key: Optional[str] = None):
    if role not in {"master", "device", "guest"}:
        raise ValueError("role must be master, device, or guest")

    api_key = raw_key or generate_api_key()
    expires_at = None
    if expires_in_days:
        expires_at = (datetime.utcnow() + timedelta(days=expires_in_days)).isoformat()

    record = ApiKeyRecord(
        id=str(uuid.uuid4()) if not raw_key else "bootstrap-master",
        label=label,
        role=role,
        key_hash=_hash_key(api_key),
        created_at=datetime.utcnow().isoformat(),
        expires_at=expires_at,
        revoked=False,
    )
    _KEYS[record.key_hash] = record
    return api_key, record


def init_api_keys():
    if settings.MASTER_BOOTSTRAP_KEY:
        create_api_key("bootstrap-master", "master", raw_key=settings.MASTER_BOOTSTRAP_KEY)


def list_api_keys():
    result = []
    for record in _KEYS.values():
        item = asdict(record)
        item.pop("key_hash", None)
        result.append(item)
    return result


def revoke_api_key(key_id: str):
    for key_hash, record in _KEYS.items():
        if record.id == key_id:
            _KEYS[key_hash] = ApiKeyRecord(**{**asdict(record), "revoked": True})
            return True
    return False


def validate_api_key(api_key: str) -> ApiKeyRecord:
    record = _KEYS.get(_hash_key(api_key))
    if not record or record.revoked:
        raise HTTPException(status_code=401, detail="Invalid API key.")
    if record.expires_at and datetime.fromisoformat(record.expires_at) < datetime.utcnow():
        raise HTTPException(status_code=401, detail="API key expired.")
    return record


def apply_rate_limit(record: ApiKeyRecord):
    now = time.time()
    window = settings.API_RATE_LIMIT_WINDOW_SECONDS
    bucket = _RATE_BUCKETS.get(record.id, {"reset_at": now + window, "count": 0})

    if now > bucket["reset_at"]:
        bucket = {"reset_at": now + window, "count": 0}

    bucket["count"] += 1
    _RATE_BUCKETS[record.id] = bucket

    if bucket["count"] > _role_limit(record.role):
        raise HTTPException(status_code=429, detail="Rate limit exceeded.")


async def require_api_key(x_api_key: str = Header(..., alias="x-api-key")) -> ApiKeyRecord:
    record = validate_api_key(x_api_key)
    apply_rate_limit(record)
    return record
