"""One stateless Streamable HTTP manager per FastAPI lifespan."""

import os
from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from mcp.server.fastmcp import FastMCP
from mcp.server.transport_security import TransportSecuritySettings
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import Headers
from starlette.responses import JSONResponse

from app.api.auth import identity
from app.api.mcp_tokens import PREFIX
from app.mcp_server.runtime import principal, token_identity
from app.mcp_server.tools import tools


@asynccontextmanager
async def lifespan(app):
    origins = [
        os.getenv("FRONTEND_URL", "http://localhost:5173"),
        os.getenv("BACKEND_URL", "http://localhost:8000"),
    ]
    if os.getenv("RENDER_EXTERNAL_URL"):
        origins.append(os.environ["RENDER_EXTERNAL_URL"])
    origins.extend(filter(None, os.getenv("MCP_ALLOWED_ORIGINS", "").split(",")))
    hosts = [
        "localhost:*",
        "127.0.0.1:*",
        "[::1]:*",
        *[urlsplit(url).netloc for url in origins],
    ]
    server = FastMCP(
        "Twiggy Genie",
        stateless_http=True,
        json_response=True,
        transport_security=TransportSecuritySettings(
            enable_dns_rebinding_protection=True,
            allowed_hosts=hosts,
            allowed_origins=origins,
        ),
    )
    for tool in tools:
        server.add_tool(tool, structured_output=True)
    server.streamable_http_app()
    app.state.manager = server.session_manager
    async with server.session_manager.run():
        yield


class Endpoint:
    async def __call__(self, scope, receive, send):
        headers = Headers(scope=scope)
        scheme, _, token = headers.get("authorization", "").partition(" ")
        try:
            if (
                scheme.lower() != "bearer"
                or not token
                or not token.isascii()
                or len(token.split()) != 1
                or token.strip() != token
            ):
                raise HTTPException(401, "Bearer token required")
            if token.startswith(PREFIX):
                subject = await run_in_threadpool(token_identity, token)
            else:
                subject = await run_in_threadpool(
                    identity,
                    HTTPAuthorizationCredentials(scheme="Bearer", credentials=token),
                )
        except HTTPException as exc:
            response = JSONResponse(
                {"detail": exc.detail},
                status_code=exc.status_code,
                headers={"WWW-Authenticate": "Bearer"}
                if exc.status_code == 401
                else {},
            )
            return await response(scope, receive, send)
        marker = principal.set(subject)
        try:
            await scope["app"].state.manager.handle_request(scope, receive, send)
        finally:
            principal.reset(marker)
