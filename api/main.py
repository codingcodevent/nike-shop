"""FastAPI application factory serving storefront, admin panel, uploads, and APIs."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from aiogram import Bot
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from api.routers.admin_dashboard import router as admin_dashboard_router
from api.routers.admin_products import router as admin_products_router
from api.routers.admin_promos import router as admin_promos_router
from api.routers.auth import router as auth_router
from api.routers.store import router as store_router
from bot.config import Settings, get_settings
from bot.db.engine import create_db_engine, create_session_factory, init_db
from bot.db.seed import seed_initial_data

PROJECT_ROOT = Path(__file__).resolve().parent.parent


def create_app(
    settings: Settings | None = None,
    *,
    session_factory: async_sessionmaker[AsyncSession] | None = None,
    bot: Bot | None = None,
) -> FastAPI:
    """Build and configure FastAPI app with lifespan DB initialization and static mounts."""
    resolved_settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        owns_engine = session_factory is None
        engine = None
        active_factory = session_factory

        if active_factory is None:
            engine = create_db_engine(resolved_settings.DATABASE_URL)
            await init_db(engine)
            active_factory = create_session_factory(engine)

        app.state.settings = resolved_settings
        app.state.session_factory = active_factory
        app.state.bot = bot

        Path(resolved_settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
        async with active_factory() as session:
            await seed_initial_data(session, resolved_settings)
            await session.commit()

        try:
            yield
        finally:
            if owns_engine and engine is not None:
                await engine.dispose()

    app = FastAPI(
        title=f"{resolved_settings.STORE_NAME} API",
        version="1.0.0",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.state.settings = resolved_settings
    app.state.session_factory = session_factory
    app.state.bot = bot

    @app.get("/api/health", tags=["health"])
    async def healthcheck() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(auth_router)
    app.include_router(store_router)
    app.include_router(admin_products_router)
    app.include_router(admin_promos_router)
    app.include_router(admin_dashboard_router)

    upload_dir = Path(resolved_settings.UPLOAD_DIR)
    upload_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=str(upload_dir)), name="uploads")

    assets_dir = PROJECT_ROOT / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    frontend_dist = PROJECT_ROOT / "frontend" / "dist"
    bundle_dir = frontend_dist / "bundle"
    if bundle_dir.exists():
        app.mount("/bundle", StaticFiles(directory=str(bundle_dir)), name="bundle")

    spa_index = frontend_dist / "index.html"

    @app.get("/", include_in_schema=False)
    async def serve_spa_root() -> FileResponse:
        if spa_index.exists():
            return FileResponse(spa_index)
        raise HTTPException(status_code=404, detail="Frontend build not found")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa_routes(full_path: str) -> FileResponse:
        if full_path.startswith(("api/", "api", "uploads/", "assets/", "bundle/")):
            raise HTTPException(status_code=404, detail="Not found")
        if spa_index.exists():
            return FileResponse(spa_index)
        raise HTTPException(status_code=404, detail="Frontend build not found")

    return app


def get_asgi_app() -> FastAPI:
    """Lazy ASGI entrypoint for `uvicorn api.main:get_asgi_app --factory`."""
    return create_app()
