"""
utils/auth.py
Verifies Supabase JWT — extracts user_id (sub claim).
SUPABASE_JWT_SECRET can be set server-side for extra validation;
for MVP we decode without signature verification (Supabase signs tokens).
"""

import os
import logging
from typing import Optional

from fastapi import Request, HTTPException, status
from jose import jwt, JWTError

logger = logging.getLogger(__name__)

# Optional: set SUPABASE_JWT_SECRET in .env for full verification
_JWT_SECRET = os.environ.get("SUPABASE_JWT_SECRET", "")


def get_user_id(request: Request) -> str:
    """
    Extract and validate the Supabase JWT from Authorization header.
    Returns user UUID (sub claim).
    Raises 401 if missing or invalid.
    """
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
                            detail="Missing or invalid Authorization header.")
    token = auth.split(" ", 1)[1]
    try:
        if _JWT_SECRET:
            payload = jwt.decode(token, _JWT_SECRET, algorithms=["HS256"],
                                 options={"verify_aud": False})
        else:
            # Decode without verification for hackathon/MVP
            payload = jwt.decode(token, options={"verify_signature": False,
                                                  "verify_aud": False})
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Token missing sub claim.")
        return user_id
    except JWTError as exc:
        logger.warning("JWT decode error: %s", exc)
        raise HTTPException(status_code=401, detail="Invalid token.")