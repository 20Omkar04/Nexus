"""
utils/database.py
Database helpers — Turso (LibSQL) for interaction analytics,
Supabase PostgREST for survey/user data.
Connections are created per-request using user-supplied keys.
"""

import logging
import os
from typing import Any, Dict, List, Optional

import httpx
import libsql_client

logger = logging.getLogger(__name__)

# ── Turso (LibSQL) ───────────────────────────────────────────

def get_turso_client(url: str, token: str) -> Optional[libsql_client.Client]:
    if not url or not token:
        return None
    try:
        return libsql_client.create_client_sync(url=url, auth_token=token)
    except Exception as exc:
        logger.error("Turso connect error: %s", exc)
        return None


def turso_execute(url: str, token: str, sql: str, params: list = None) -> Optional[Any]:
    client = get_turso_client(url, token)
    if not client:
        return None
    try:
        rs = client.execute(sql, params or [])
        client.close()
        return rs
    except Exception as exc:
        logger.error("Turso execute error: %s", exc)
        try: client.close()
        except: pass
        return None


def save_interaction_turso(url: str, token: str, user_id: str, role: str,
                            content: str, sentiment: float = 0.0, trigger_hit: bool = False):
    turso_execute(url, token, """
        INSERT INTO interactions (user_id, role, content, sentiment, trigger_hit)
        VALUES (?, ?, ?, ?, ?)
    """, [user_id, role, content, sentiment, int(trigger_hit)])


def get_interaction_stats_turso(url: str, token: str, user_id: str, days: int = 7) -> Dict:
    rs = turso_execute(url, token, f"""
        SELECT COUNT(*) AS total, SUM(trigger_hit) AS triggers,
               COUNT(DISTINCT DATE(created_at)) AS active_days,
               AVG(sentiment) AS avg_sent
        FROM   interactions
        WHERE  user_id = ?
          AND  created_at >= datetime('now','-{days} days')
    """, [user_id])
    if not rs or not rs.rows:
        return {"total": 0, "triggers": 0, "active_days": 0, "avg_sent": 0.0}
    cols = [c.name for c in rs.columns]
    return dict(zip(cols, rs.rows[0]))


def get_recent_interactions_turso(url: str, token: str, user_id: str, limit: int = 6) -> List[Dict]:
    rs = turso_execute(url, token, """
        SELECT role, content, sentiment, created_at
        FROM   interactions
        WHERE  user_id = ?
        ORDER  BY created_at DESC LIMIT ?
    """, [user_id, limit])
    if not rs:
        return []
    cols = [c.name for c in rs.columns]
    return list(reversed([dict(zip(cols, r)) for r in rs.rows]))


def delete_old_interactions_turso(url: str, token: str, days: int = 15):
    """Called by APScheduler — deletes interactions older than N days."""
    turso_execute(url, token, f"""
        DELETE FROM interactions WHERE created_at < datetime('now','-{days} days')
    """)
    logger.info("TTL cleanup: deleted interactions older than %d days.", days)


# ── Supabase PostgREST ───────────────────────────────────────

class SupabaseDB:
    """Thin async wrapper around Supabase REST API."""

    def __init__(self, url: str, anon_key: str, access_token: str = ""):
        self.base = url.rstrip("/") + "/rest/v1"
        self.headers = {
            "apikey":        anon_key,
            "Authorization": f"Bearer {access_token or anon_key}",
            "Content-Type":  "application/json",
            "Prefer":        "return=representation",
        }

    async def select(self, table: str, params: dict = None) -> List[Dict]:
        async with httpx.AsyncClient() as c:
            res = await c.get(f"{self.base}/{table}",
                              headers=self.headers, params=params or {})
            res.raise_for_status()
            return res.json()

    async def insert(self, table: str, data: dict) -> Dict:
        async with httpx.AsyncClient() as c:
            res = await c.post(f"{self.base}/{table}",
                               headers=self.headers, json=data)
            res.raise_for_status()
            rows = res.json()
            return rows[0] if rows else {}

    async def update(self, table: str, data: dict, match: dict) -> List[Dict]:
        params = {k: f"eq.{v}" for k, v in match.items()}
        async with httpx.AsyncClient() as c:
            res = await c.patch(f"{self.base}/{table}",
                                headers=self.headers, json=data, params=params)
            res.raise_for_status()
            return res.json()

    async def delete(self, table: str, match: dict):
        params = {k: f"eq.{v}" for k, v in match.items()}
        async with httpx.AsyncClient() as c:
            res = await c.delete(f"{self.base}/{table}",
                                 headers=self.headers, params=params)
            res.raise_for_status()

    async def upsert(self, table: str, data: dict) -> Dict:
        headers = {**self.headers, "Prefer": "resolution=merge-duplicates,return=representation"}
        async with httpx.AsyncClient() as c:
            res = await c.post(f"{self.base}/{table}",
                               headers=headers, json=data)
            res.raise_for_status()
            rows = res.json()
            return rows[0] if rows else {}