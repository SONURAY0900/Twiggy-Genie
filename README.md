# Twiggy Genie

Phase 4 includes the commerce and authentication APIs, PostgreSQL catalogue and a development connection screen. The ordering UI, MCP server and Genie agent are pending. See [the design](ARCHITECTURE.md).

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

## Commerce API

Use the interactive [FastAPI docs](http://localhost:8000/docs) for request fields and bearer authentication. Configure SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for Supabase Auth. Set JWT_SECRET to an independent random secret of at least 32 characters on the backend only.

1. Send email and password to POST `/api/auth/signup`. Complete email confirmation if requested. POST `/api/auth/login` returns the Supabase session. Pass the access token as a bearer token. PUT `/api/profile` saves address, coordinates, city, diet, allergens and budget in rupees.
2. For isolated tests, POST `/api/eval/token` with `{"city":"Bengaluru","diet":"veg","allergens":["peanut"],"budget":500}`. Use the returned token for 24 hours. Test profiles start at city-centre coordinates.
3. GET `/api/restaurants` accepts q, cuisine, veg, max_price, min_rating, min_spice and max_eta. GET `/api/restaurants/R001/menu` returns eligible dishes. Availability uses the supplied is_open flag. ETA assumes travel at 20 km/h.
4. POST `/api/cart/items` with `{"dish_id":"D0001","quantity":1}`. GET `/api/cart` shows totals. PATCH or DELETE `/api/cart/items/D0001` changes quantity or removes the item. The cart can exceed the default budget but checkout then requires explicit approval.
5. POST `/api/orders/preview` returns a five-minute confirmation. Show the preview and wait for consent before sending `{"confirmation_id":"<id>","confirmed":true}` to POST `/api/orders`. Include `accept_over_budget: true` only when explicitly authorized. For SECOND_APPROVAL_REQUIRED, ask again and repeat with `second_approval: true` after the second approval.
6. GET `/api/orders` lists orders. GET `/api/orders/{order_id}` returns items and history. Reads advance the simulation at 5%, 15%, 65% and 100% of the estimated duration. POST `/api/orders/{order_id}/cancel` works while placed or accepted.

## Checks

Set TEST_DATABASE_URL to a separate migrated, seeded PostgreSQL database in the test process environment to include the commerce tests. Each uses a rolled-back transaction. Supabase Auth responses are mocked. Without that variable the integration tests skip.

From backend run `.venv\Scripts\python -m pytest -q` and `.venv\Scripts\ruff check app tests`. From frontend run `npm.cmd run lint`, `npm.cmd run build` and `npm.cmd test`. Playwright uses installed Edge on Windows and Playwright Chromium elsewhere. The browser test starts both servers if needed.

## AI usage log

Codex assisted with dataset inspection, architecture planning, scaffolding, dependency setup, connectivity tests, database migration, catalogue import, authentication, commerce endpoints and tests. The 40 agent evaluation intents have not been run yet.
