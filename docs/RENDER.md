# Render release checklist

Deployment is pending owner approval. Use the [Blueprint](../render.yaml) on the reviewed main commit. Keep the API at repository root so the agent can read the supplied catalogue.

## Before releasing

1. Confirm the target database and take a backup before upgrading an existing installation. Use a separate administrative session with the target SSL-enabled `DATABASE_URL`. Keep credentials out of shell history and Git.
2. Run the following from the repository root with the backend virtual environment active.

```sh
python -m pip install -r backend/requirements.txt
cd backend
python -m alembic upgrade head
python -m alembic current
python -m scripts.seed
```

The current head is `004_mcp_tokens`. Seed verifies 120 restaurants and 3,000 dishes before commit. Repeating it restores matching IDs to the supplied catalogue, including prices and availability. Skip the seed on an existing current database if local changes must be preserved. Keep these operations separate from API startup.

## Service settings

| Service | Variables | Values |
| --- | --- | --- |
| API | PYTHON_VERSION, GROQ_MODEL | Use the pinned Blueprint values. |
| API | DATABASE_URL, GROQ_API_KEY | Server-only PostgreSQL URI and Groq credential. Check model access for chat, transcription and speech. |
| API | JWT_SECRET | Generate once through the Blueprint. Preserve across restarts. |
| API | SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY | Project URL and publishable key for the same project as the database. |
| API | FRONTEND_URL, MCP_ALLOWED_ORIGINS | Exact HTTPS site origin and comma-separated trusted Inspector origins. Review localhost defaults before release. |
| Static site | NODE_VERSION, VITE_API_URL | Pinned Node version and public API origin without a trailing slash. |
| Static site | VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY | Matching public Supabase values. All Vite values are visible to visitors. |

The API installs `pip install -r backend/requirements.txt` and starts with `cd backend && python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT`. The static service runs `npm ci && npm run build` in `frontend` and publishes `dist`. Keep the SPA rewrite. Update both origins if Render assigns different names, rebuild the site and allow its email redirects in Supabase Auth.

## After approval and deployment

- Check `GET /health` for HTTP 200 and `{"status":"ok"}`. It tests process liveness only. Sign in and load a menu to check Auth, CORS and database access.
- In a private browser window, sign up, verify email, onboard in Bengaluru and reload a restaurant deep link. Place a simulated order for one Mysore Masala Dosa at Chaat Hub 1. Check the preview, expiry, tracking updates, early cancellation and reorder review.
- On a separate test account repeat through Genie. Check streaming text, tool traces, microphone permission, transcript review and explicit confirmation. Connect MCP Inspector to the API's `/mcp` over Streamable HTTP with a fresh profile token. Verify the eight tools, then revoke the token.
- Check cold starts and uptime through the judging window. Record actual public URLs and recheck them in a private browser before submission.
