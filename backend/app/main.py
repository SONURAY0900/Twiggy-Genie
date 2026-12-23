from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic_settings import BaseSettings, SettingsConfigDict
from starlette.routing import Route

from app.api import (
    addresses,
    auth,
    cart,
    catalogue,
    chat,
    geo,
    mcp_tokens,
    orders,
    tracking,
    voice,
)
from app.mcp_server.server import Endpoint, lifespan


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    frontend_url: str = "http://localhost:5173"


settings = Settings()
app = FastAPI(title="Twiggy Genie", version="0.1.0", lifespan=lifespan)
app.router.routes.append(Route("/mcp", Endpoint(), methods=["GET", "POST", "DELETE"]))
app.include_router(tracking.router, prefix="/api")
app.include_router(orders.router, prefix="/api")
app.include_router(cart.router, prefix="/api")
app.include_router(catalogue.router, prefix="/api")
app.include_router(geo.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(addresses.router, prefix="/api")
app.include_router(mcp_tokens.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
app.include_router(voice.router, prefix="/api")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.exception_handler(RequestValidationError)
async def validation_error(request, exc):
    # Keep passwords and other request values out of validation responses.
    return JSONResponse(
        status_code=422,
        content={"detail": [{"loc": e["loc"], "msg": e["msg"]} for e in exc.errors()]},
    )
