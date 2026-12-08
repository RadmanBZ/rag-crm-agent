from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.core.config import get_settings
from app.core.errors import install_error_handlers
from app.core.logging import configure_logging
from app.db.session import dispose_engine, system_session
from app.modules.analytics.api import router as analytics_router
from app.modules.auth.api import router as auth_router
from app.modules.chat.api import router as chat_router
from app.modules.crm.api import router as crm_router
from app.modules.inbox.api import router as inbox_router
from app.modules.knowledge.api import router as knowledge_router
from app.modules.widget.api import router as widget_router


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    configure_logging(json=get_settings().env == "prod")
    yield
    await dispose_engine()


def create_app() -> FastAPI:
    s = get_settings()
    app = FastAPI(title="RAYZA CRM API", version="0.1.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=s.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    install_error_handlers(app)
    for r in (
        auth_router,
        knowledge_router,
        chat_router,
        inbox_router,
        crm_router,
        widget_router,
        analytics_router,
    ):
        app.include_router(r, prefix="/api/v1")

    @app.get("/healthz", tags=["ops"])
    async def healthz() -> dict[str, str]:
        async with system_session() as session:
            await session.execute(text("SELECT 1"))
        return {"status": "ok"}

    return app


app = create_app()
