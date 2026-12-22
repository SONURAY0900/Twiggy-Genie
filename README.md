# Twiggy Genie

Phase 2 provides a React development screen and a FastAPI health endpoint. Ordering, MCP tools, authentication and the agent are pending. See [the design](ARCHITECTURE.md).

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

## Checks

From backend run `.venv\Scripts\python -m pytest -q` and `.venv\Scripts\ruff check app tests`. From frontend run `npm.cmd run lint`, `npm.cmd run build` and `npm.cmd test`. Playwright uses installed Edge on Windows and Playwright Chromium elsewhere. The browser test starts both servers if needed.

## AI usage log

Codex assisted with dataset inspection, architecture planning, scaffolding, dependency setup and connectivity tests. No ordering evaluations have been run.
