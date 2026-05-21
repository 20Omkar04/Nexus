"""
backend/main.py
Nexus FastAPI application — entry point.
Mounts all API routers, configures CORS, starts APScheduler.
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from backend.api.chat import router as chat_router
from backend.api.metrics import router as metrics_router
from backend.api.survey import router as survey_router
from backend.api.user import router as user_router
from backend.scheduler.cleanup import run_cleanup

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s — %(message)s")
logger = logging.getLogger("nexus")

# ── Scheduler ────────────────────────────────────────────────

scheduler = AsyncIOScheduler()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Delete interactions older than 15 days — runs at 03:00 UTC daily
    scheduler.add_job(run_cleanup, "cron", hour=3, minute=0, id="ttl_cleanup")
    scheduler.start()
    logger.info("Scheduler started.")
    yield
    scheduler.shutdown(wait=False)
    logger.info("Scheduler stopped.")


# ── App ──────────────────────────────────────────────────────

app = FastAPI(
    title="Nexus Recovery API",
    version="1.0.0",
    description="AI-powered addiction recovery companion backend.",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url=None,
)

# CORS — allow the frontend origin (update in production)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],          # Restrict to your domain in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Nexus-Keys"],
)

# ── Routers ──────────────────────────────────────────────────

app.include_router(chat_router,    prefix="/api")
app.include_router(metrics_router, prefix="/api")
app.include_router(survey_router,  prefix="/api")
app.include_router(user_router,    prefix="/api")


@app.get("/health")
async def health():
    return {"status": "ok", "service": "nexus-api"}