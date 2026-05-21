"""
utils/keys.py
Extracts user-supplied API keys from the X-Nexus-Keys header.
Keys are base64-encoded JSON — passed per-request, never persisted server-side.
"""

import base64
import json
import logging
from dataclasses import dataclass, field
from typing import Optional

from fastapi import Request

logger = logging.getLogger(__name__)


@dataclass
class UserKeys:
    openrouter_key: str = ""
    gemini_key:     str = ""
    hf_token:       str = ""
    turso_url:      str = ""
    turso_token:    str = ""


def extract_keys(request: Request) -> UserKeys:
    """
    Read X-Nexus-Keys header → decode base64 JSON → return UserKeys.
    Falls back to empty strings (all providers will fail gracefully).
    """
    raw = request.headers.get("X-Nexus-Keys", "")
    if not raw:
        return UserKeys()
    try:
        decoded = base64.b64decode(raw + "==").decode("utf-8")
        data    = json.loads(decoded)
        return UserKeys(
            openrouter_key = data.get("openrouter_key", ""),
            gemini_key     = data.get("gemini_key",     ""),
            hf_token       = data.get("hf_token",       ""),
            turso_url      = data.get("turso_url",       ""),
            turso_token    = data.get("turso_token",     ""),
        )
    except Exception as exc:
        logger.warning("Failed to decode X-Nexus-Keys: %s", exc)
        return UserKeys()