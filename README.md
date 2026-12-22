# Twiggy Genie

Phase 3 includes a PostgreSQL schema and verified catalogue import alongside the development screen and health endpoint. Ordering, MCP tools, authentication and the agent are pending. See [the design](ARCHITECTURE.md).

## Local development on Windows

Tested runtimes are Node.js 24 and Python 3.13. Run each block in a separate PowerShell terminal from the project root. Skip the virtual environment creation and package installation commands if already installed.

### Backend

```powershell
Set-Location backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn app.main:app --reload
```

### Frontend

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open [the development page](http://localhost:5173) and [API docs](http://localhost:8000/docs). No keys are needed for the health check.

## Configuration

Use the .env.example files in frontend and backend as templates for local .env files. Keep credentials out of Git. Only public browser configuration belongs in VITE_ variables. Set DATABASE_URL to the Supabase PostgreSQL session pooler URI with SSL enabled. From backend, run `.venv\Scripts\python -m app.database.connection` for a read-only connection check. It does not seed the database.

## Database setup

Select the private `twiggy` schema in Supabase Table Editor. The backend uses a PostgreSQL connection. Browser roles have no direct schema access. The hosted project already contains revision `001_core`. For a new database set DATABASE_URL in backend/.env and run from backend in PowerShell

```powershell
.venv\Scripts\python -m app.database.connection
.venv\Scripts\python -m alembic upgrade head
.venv\Scripts\python -m scripts.seed
```

The seed command updates matching dataset IDs, including prices and availability. It verifies all fields before committing and leaves unrelated rows intact. Prices convert from whole rupees to integer paise. The actual spice range is 0–5, including 430 zero values. Keep the 40 intents in dataset/intents.json for evaluation. LangGraph will manage its own checkpoint tables when the agent is integrated.

## Checks

From backend run `.venv\Scripts\python -m pytest -q` and `.venv\Scripts\ruff check app tests`. From frontend run `npm.cmd run lint`, `npm.cmd run build` and `npm.cmd test`. Playwright uses installed Edge on Windows and Playwright Chromium elsewhere. The browser test starts both servers if needed.

## AI usage log

Codex assisted with dataset inspection, architecture planning, scaffolding, dependency setup, connectivity tests, database migration and catalogue import. No ordering evaluations have been run.
