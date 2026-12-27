# Twiggy Genie

Twiggy Genie is a React food ordering demo. Ask Genie for a meal in natural language or browse nearby menus, review your cart and track a simulated order. The LangGraph agent uses Groq and eight authenticated MCP tools. [Open the live app](https://twiggy-genie-7vkv.onrender.com/) · [API reference](https://twiggy-genie-api-fm46.onrender.com/docs) · [Health check](https://twiggy-genie-api-fm46.onrender.com/health). See [the design](ARCHITECTURE.md).

The redesigned interface uses shared light and dark tokens, route-level loading and 309 local [licensed photographs](docs/IMAGE_CREDITS.md). Images illustrate cuisines and dishes. Prices, availability and dietary warnings come from the API.

![Twiggy Genie desktop home](docs/screenshots/home-1440.jpg)

[Sign in](docs/screenshots/login.png) · [Desktop signup](docs/screenshots/signup-desktop.jpg) · [Mobile signup](docs/screenshots/signup.png) · [View Home on mobile](docs/screenshots/home-390.jpg) · [Desktop menu](docs/screenshots/menu-1440.jpg) · [Mobile menu](docs/screenshots/menu-360.jpg)

[Browse dishes on desktop](docs/screenshots/dishes-1440.jpg) · [Browse dishes on mobile](docs/screenshots/dishes-360.jpg)

[Checkout on desktop](docs/screenshots/checkout-1440.jpg) · [Checkout on mobile](docs/screenshots/checkout-360.jpg)

[Live tracking](docs/screenshots/track-1440.jpg) · [Mobile tracking](docs/screenshots/track-360.jpg) · [Order history](docs/screenshots/orders-1440.jpg) · [Mobile history](docs/screenshots/orders-360.jpg). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

## Test login and evaluator access

- **Web app** — [Create an account](https://twiggy-genie-7vkv.onrender.com/signup) using an email you control, confirm the email if prompted and [sign in](https://twiggy-genie-7vkv.onrender.com/login). There is no shared password. Choose Bengaluru for the walkthrough below.
- **API and MCP** — No email or password is required for a fresh evaluation profile. Follow the [PowerShell example](#mcp-client-setup) to request a 24-hour bearer token. Connect your MCP client to `https://twiggy-genie-api-fm46.onrender.com/mcp` over Streamable HTTP. Use the token only for the API and MCP. It does not sign you into the browser.
- **Feature status** — The live app supports catalogue browsing, Genie chat, voice controls, cart review, checkout and tracking. Orders, payment and rider movement are simulated. The [evaluation report](#phase-9-evaluation) records 34 of 40 tasks passed and explains the six unresolved cases. The free backend may take time to wake up on the first request.

## Try the app

1. Visit /signup to register with your name, email, phone and password. Confirm your email if prompted. Sign in at /login and complete your delivery profile to unlock ordering.
2. Home starts with **All cities**. Switch between **Restaurants** and **Dishes** or choose a city to narrow the results without changing your delivery address. The supplied catalogue has 120 venues and 3,000 menu items across six cities. Dishes appear 48 per page. Search by restaurant, cuisine or dish. Open a restaurant to see matching dishes or choose **View full menu**. Use **Ask Genie** to try “Order one Mysore Masala Dosa under ₹500” in Bengaluru. Expand the tool calls to see what Genie checked.
3. Use the desktop cart drawer or mobile cart bar to edit quantities. Choose **Checkout**, check your address, ETA and cash-on-delivery total, then select **Review order**. Confirm within five minutes. Cart changes require a fresh preview. Orders above ₹2,000 need a second approval. Orders are simulated. No money changes hands and no food is dispatched. Open Orders to track progress or cancel while eligible.
4. Sign out from Account. Automated evaluations use the separate /api/eval/token endpoint.

### Tracking and repeat orders

Open **Track order** from checkout, chat or **Orders**. The timeline follows server events. The map shows saved pickup and delivery pins. The simulated rider waits at the restaurant until dispatch and then moves along a straight line. Older orders without saved pins show the receipt and timeline. You can cancel while placed or accepted.

Select **Reorder** in history to rebuild the cart at current prices. Confirm replacement if the cart already contains food. Check the new total and delivery address, then request a fresh preview before confirming. Any unavailable or restricted item stops the entire reorder.

### Delivery setup

Mobile walkthrough · [Diet](docs/screenshots/diet.png) · [Preferences](docs/screenshots/preferences.png) · [Delivery pin](docs/screenshots/address.png) with map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

First-time accounts go to `/onboarding`. Select a diet, allergen exclusions and a budget, then choose a delivery pin. Search a public locality or landmark with Enter, select a city, or use device location. If permission is denied the picker starts in Bengaluru. Drag the pin, click the map or use arrow keys to pan and choose **Use map centre**. Enter the flat and street separately. Use **Account → Saved addresses** to add, edit or remove addresses and select a default. Changing the default city clears your cart and starts a new chat. Choose another default before deleting the current one.

The API accepts pins within 30 km of Bengaluru, Mumbai, Delhi, Chennai, Hyderabad or Pune. Try Ranchi to see the unsupported-area message. Changing cities clears the current cart. Saving profile changes requires a fresh order preview.

Locality search uses [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) on explicit submission. Only put public place names in the search field. The browser loads [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) for the visible area. The search provider and the tile server require internet access.

## Local development on Windows

Open the repository root in VS Code. After the one-time setup below, start both servers from one PowerShell terminal.

```powershell
npm run dev
```

React and FastAPI reload when their files change. The launcher starts Vite and the backend virtual environment directly. A database connection opens in the background while the API starts. Home requests the catalogue alongside profile verification and renders results only after verification. The first Genie message may take longer because it loads the AI libraries on demand. Press Ctrl+C to stop both services and enter Y if Windows asks to terminate the batch job. If PowerShell blocks npm.ps1, use `npm.cmd run dev`. Stop any previous servers on ports 5173 and 8000 first.

### One-time setup for a fresh clone

Use Node.js 24 and Python 3.13. Run from the repository root and configure the environment files as described below.

```powershell
npm.cmd ci
npm.cmd --prefix frontend ci
python -m venv backend\.venv
backend\.venv\Scripts\python -m pip install -r backend\requirements.txt
```

If port 8000 is occupied by another application, set both `$env:TWIGGY_DEV_PORT="8027"` and `$env:VITE_API_URL="http://127.0.0.1:8027"` in the current PowerShell session before starting.

To start just one service, use `npm run dev:api` or `npm run dev:web` from the root.

Open [the development page](http://localhost:5173) and [API docs](http://localhost:8000/docs). No keys are needed for the health check.

Set `VITE_API_URL` to the API origin without a trailing slash. For email sign-in set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the same Supabase project as the API. Restart Vite after editing the environment. Keep the database password, JWT secret and Groq key on the server.

## Configuration

Use the .env.example files in frontend and backend as templates for local .env files. Keep credentials out of Git. Only public browser configuration belongs in VITE_ variables. Set DATABASE_URL to the Supabase PostgreSQL session pooler URI with SSL enabled. From backend, run `.venv\Scripts\python -m app.database.connection` for a read-only connection check. It does not seed the database.

## Database setup

Select the private `twiggy` schema in Supabase Table Editor. The backend uses a PostgreSQL connection. Browser roles have no direct schema access. The hosted project contains revision `002_limits`. For a new database set DATABASE_URL in backend/.env and run from backend in PowerShell

```powershell
.venv\Scripts\python -m app.database.connection
.venv\Scripts\python -m alembic upgrade head
.venv\Scripts\python -m scripts.seed
```

The seed command updates matching dataset IDs, including prices and availability. It verifies all fields before committing and leaves unrelated rows intact. Prices convert from whole rupees to integer paise. The actual spice range is 0–5, including 430 zero values. Keep the 40 intents in dataset/intents.json for evaluation.

## Commerce API

Use the interactive [FastAPI docs](http://localhost:8000/docs) for request fields and bearer authentication. Configure SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for Supabase Auth. Set JWT_SECRET to an independent random secret of at least 32 characters on the backend only.

1. Send email and password to POST `/api/auth/signup`. Complete email confirmation if requested. POST `/api/auth/login` returns the Supabase session. Pass the access token as a bearer token. PUT `/api/profile` saves address, coordinates, city, diet, allergens and budget in rupees.
2. For isolated tests, POST `/api/eval/token` with `{"city":"Bengaluru","diet":"veg","allergens":["peanut"],"budget":500}`. Use the returned token for 24 hours. Test profiles start at city-centre coordinates.
3. GET `/api/restaurants` accepts q, cuisine, veg, max_price, min_rating, min_spice and max_eta. GET `/api/restaurants/R001/menu` returns eligible dishes. Home uses `browse=true&city=all` or a supported city name for read-only exploration across cities. GET `/api/dishes` supports the same browsing filters plus sort and offset. Remote menus have no delivery ETA and cannot be added to the cart. Availability uses the supplied is_open flag. ETA assumes travel at 20 km/h.
4. POST `/api/cart/items` with `{"dish_id":"D0001","quantity":1}`. GET `/api/cart` shows totals. PATCH or DELETE `/api/cart/items/D0001` changes quantity or removes the item. The cart can exceed the default budget but checkout then requires explicit approval.
5. POST `/api/orders/preview` returns a five-minute confirmation. Show the preview and wait for consent before sending `{"confirmation_id":"<id>","confirmed":true}` to POST `/api/orders`. Include `accept_over_budget: true` only when explicitly authorized. For SECOND_APPROVAL_REQUIRED, ask again and repeat with `second_approval: true` after the second approval.
6. GET `/api/orders` lists orders. GET `/api/orders/{order_id}` returns items and history. Reads advance the simulation at 5%, 15%, 65% and 100% of the estimated duration. POST `/api/orders/{order_id}/cancel` works while placed or accepted.

## Profile and MCP access

[Desktop profile](docs/screenshots/profile-1440.jpg) · [Mobile profile](docs/screenshots/profile-360.jpg)

[Genie on desktop](docs/screenshots/genie-1440.jpg) · [Genie on mobile](docs/screenshots/genie-360.jpg)

Open **Account** to edit your name, contact phone and food preferences. The sign-in email is read-only. **Sign out** ends this browser session. Run the Alembic upgrade above before using the updated API with an older installation.

Under **MCP access**, generate a token and copy it before closing the dialog. Only one token can be active per account. It expires after 30 days for registered accounts or one day for evaluation profiles. Signing out leaves the client connected. Revoke the token to disconnect it. Only share the token with a trusted MCP client because it can use all eight tools, including ordering and cancellation.

## MCP client setup

For a registered account, use the token from **Account → MCP access** with the Inspector instructions below. For a separate evaluation account, run the following in PowerShell. To test locally instead, start a seeded backend with JWT_SECRET and change `$base` to `http://127.0.0.1:8000`. Keep the returned token private.

```powershell
$base = "https://twiggy-genie-api-fm46.onrender.com"
$profile = @{city="Bengaluru"; diet="veg"; allergens=@("peanut"); budget=500}
$session = Invoke-RestMethod -Method Post -Uri "$base/api/eval/token" -ContentType "application/json" -Body ($profile | ConvertTo-Json)
$session.token | Set-Clipboard
```

In MCP Inspector select **Streamable HTTP**, enter `https://twiggy-genie-api-fm46.onrender.com/mcp` (locally `http://127.0.0.1:8000/mcp`) and paste the token into the bearer token field. For a custom header use `Authorization: Bearer <token>`. Connect and list tools. Every HTTP request needs a token. A Supabase user access token also works after profile setup. For a browser origin beyond the configured frontend, set MCP_ALLOWED_ORIGINS to a comma-separated list of trusted origins and restart FastAPI. For deployment set BACKEND_URL to the HTTPS origin without a trailing slash. Render's RENDER_EXTERNAL_URL is also recognized.

| Tool | Example arguments | Result |
|---|---|---|
| search_restaurants | `{"cuisine":"South Indian","max_price":500}` | Matching restaurants in the profile city |
| get_menu | `{"restaurant_id":"R001"}` | Eligible dishes and ETAs |
| add_to_cart | `{"dish_id":"D0001","quantity":1}` | Updated cart. Optional action is add, set or remove |
| view_cart | `{}` | Items, budget warning and total |
| preview_order | `{}` | Summary and five-minute confirmation ID |
| place_order | `{"confirmation_id":"<id>","confirmed":true}` | Order ID or request for second approval |
| track_order | `{"order_id":"<id>"}` | Status, items and history |
| cancel_order | `{"order_id":"<id>"}` | Updated order if eligible |

External clients must display the preview and obtain consent before calling place_order. The server validates the token, approval flags and preview state. It cannot independently observe the conversation. The same budget and second approval rules as REST apply.

From backend run `.venv\Scripts\python -m scripts.mcp_smoke` against a running local test instance. An optional first argument sets the base URL. This uses the official Python SDK to verify tool discovery, schemas and all eight calls. It creates an evaluation user and places and cancels one simulated order. Use a test database.

## Safety rules

- Profile allergens use the dataset's seven categories. Recognized aliases include milk, soya, prawns and groundnuts. A general nut exclusion covers both peanuts and tree nuts. Unknown categories fail validation. These checks depend on catalogue declarations and cannot establish real-world food safety.
- Deploy from the repository root with the dataset directory available alongside backend. The server caches reviewed v1 names, restaurant metadata and dietary fields from the JSON files. It excludes free-text descriptions and blocks changed names, missing allergens or conflicting diet information. Review new data before replacing these files and restart the backend after changes.
- Pass an explicit whole-cart ceiling in rupees as `max_total` on add_to_cart or REST cart additions and quantity updates. For example, `{"dish_id":"D0001","max_total":350}` allows one ₹343 portion. A second portion fails even if the default budget is higher. The ceiling can only decrease until checkout or an empty cart. The separate max_price search filter limits individual dishes. Clients must supply the ceiling when the customer specifies one.
- Only the latest preview is valid. Checkout checks the saved snapshot, including prices, quantities, allergens and ETA, along with the profile version and delivery address. Changing the cart or profile requires another preview. Concurrent checkouts serialize on the profile and cart locks.

## Additional restaurant data

The supplied benchmark stays at 120 restaurants and 3,000 dishes. To reach 1,000 venues, supply 880 additional real restaurants and their menus. Put reviewed JSON arrays in the ignored directory `dataset/supplement/`. Use the same fields as the original `restaurants.json` and `dishes.json`, with new unique IDs starting at R121 and D3001. Every new venue must have a menu. Include whole rupee prices, serviceable coordinates, accurate dietary labels and confirmed allergen lists. Never use an empty allergen list for unknown ingredients.

From backend, validate without writing anything using `python -m scripts.supplement ../dataset/supplement`. Review the source, names, hours and food information manually. Validation checks structure and consistency only. Descriptions stay out of tool results.

After checking the target database, append `--insert` once to import the reviewed batch in one transaction. Conflicting IDs abort the import. Set the API process variable `TWIGGY_EXTRA_CATALOGUE` to the absolute path of the same reviewed folder and restart the API. Keep those files available to the server. Without this setting the catalogue guard rejects supplemental entries. Run the original evaluation with the variable unset and a separate original-only database.

## Voice ordering

[Explore nearby menus](docs/screenshots/discover.jpg) · [Review a voice draft](docs/screenshots/voice-360.jpg) · [Confirm the reviewed order](docs/screenshots/genie-360.jpg)

Open `/genie` on localhost or HTTPS. Allow microphone access. Hold the mic while speaking and release to transcribe. A quick tap starts hands-free recording and a second tap stops it. Keyboard users can activate the button twice. Check the transcript, edit it if necessary and press Send. Cancel discards a recording. The browser stops recording after 60 seconds.

Enable **Read replies aloud** for new replies. The speaker starts muted. Tap it again to stop playback. Starting a recording also stops playback.

Both endpoints require the same bearer token as chat and use the backend's `GROQ_API_KEY`.

- POST `/api/voice/transcribe` accepts a multipart `file` up to 5 MiB and returns `{"text":"..."}` from Whisper Large V3 Turbo.
- POST `/api/voice/speak` accepts `{"text":"..."}` up to 200 characters and returns WAV audio. The Groq organization admin must accept the [Orpheus model terms](https://console.groq.com/playground?model=canopylabs%2Forpheus-v1-english) before first use. When synthesis fails, the browser tries its own speech service. Voice availability varies by device.

To exercise voice in the optional live browser test, follow the live test setup below and set `TWIGGY_VOICE_SAMPLE` to the absolute path of a synthetic WAV saying “I would like one masala dosa please”. The test sends this recording through Whisper, edits the draft to specify Mysore Masala Dosa under ₹500 and completes the order and cancellation against the local database. Leave the variable unset for the typed test.

## Genie chat API

Open `/genie` after onboarding. Try a suggested prompt, expand the tool trace and check the cart before confirming. Reloading the tab restores the current thread. If the stream drops, reload the conversation and check Orders before sending another request.

The React client sends an authenticated POST to `/api/chat` with `{"thread_id":"<uuid>","message":"View cart"}` and reads SSE with fetch. The browser handles `tool_start`, `tool_end`, `token`, `cart`, `preview`, `order`, `error` and `done`. Tool events arrive during execution. Text chunks come from the server's reply built from verified results.

Confirm with POST `/api/chat/confirm` using `{"thread_id":"<uuid>","confirmation_id":"<current handle>","confirm_high_value":false}`. Above ₹2,000, wait for the next approval and explicitly confirm with its new handle and `confirm_high_value: true`. To decline a pending action, include `cancel: true`. The client restores messages, traces and pending actions with GET `/api/chat/{thread_id}?rich=true`.

### Evaluator and legacy chat contract

Set GROQ_API_KEY and GROQ_MODEL in backend/.env. The tested model is openai/gpt-oss-120b. Start FastAPI and get a bearer token as described above. From PowerShell, use the same $session and $base variables to try a synthetic request.

```powershell
$body = @{message="Order something spicy under 300 in 30 minutes, no peanuts"} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$base/api/chat" -Headers @{Authorization="Bearer $($session.token)"} -ContentType "application/json" -Body $body
```

POST `/api/chat` returns server-sent events. In a browser use fetch with a bearer header and consume the response stream. Save the conversation_id from the first conversation event. Include it in the next JSON body, for example `{"conversation_id":"<uuid>","message":"make it two"}`. GET `/api/chat/{conversation_id}` returns the last 100 user and assistant messages in chronological order.

- tool_started and tool_completed report real MCP calls. cart_updated, suggestions, preview and order carry structured display data.
- message_delta carries the user-facing reply. Append its text. done reports tool_calls and Groq usage when available. An error event ends a failed turn. Refresh cart and order state before retrying.
- Groq receives the current message and any unresolved clarification, then emits a typed request. LangGraph selects allowed MCP operations. The SDK uses the same authenticated /mcp endpoint via in-process HTTP. Replies use verified tool data. Tool events stream during work, while final text is composed by the application rather than streamed token by token from Groq.
- PostgreSQL stores minimal turn state as private system records. A three-minute lease prevents overlapping turns in one conversation. Send only one turn at a time. After a preview, a standalone yes authorizes that preview. Totals above ₹2,000 need a second yes. A no abandons approval while keeping the cart. Cancellation requires separate consent.
- For a live walkthrough try ordering a Mysore Masala Dosa, changing the quantity, asking for a milder replacement and confirming the new preview. Tracking and cancellation use the last placed order in that conversation unless an order ID is supplied.

## Checks

Set TEST_DATABASE_URL to a separate migrated, seeded PostgreSQL database in the test process environment to include the commerce tests. Each uses a rolled-back transaction. Supabase Auth responses are mocked. Without that variable the integration tests skip.

For the concurrency test only, set RACE_TEST_DATABASE_URL to a disposable seeded PostgreSQL instance on localhost. It commits one test user and simulated order so independent connections can compete for the same confirmation. Automated chat tests use scripted model outputs. Separate live Groq checks exercised clarification, budget constraints, quantity changes, substitutions, confirmation, tracking and cancellation with a local test database. The official Python MCP client also completed all eight tools locally.

From backend run `.venv\Scripts\python -m pytest -q` and `.venv\Scripts\ruff check app tests`. From frontend run `npm.cmd run lint`, `npm.cmd run build` and `npm.cmd test`. Playwright uses installed Edge on Windows and Playwright Chromium elsewhere. The browser test starts both servers if needed.

Run `npm.cmd run types` in frontend after changing the FastAPI schema. Run `npm.cmd run unit` for Vitest. The default browser suite uses isolated authentication, commerce and chat fixtures. For the optional live test, use a disposable seeded local PostgreSQL database. Set `DATABASE_URL` in the frontend test shell to its connection URI with host `127.0.0.1` and an explicit port. Set `TWIGGY_LIVE_TEST=1` in that shell and configure `JWT_SECRET` and `GROQ_API_KEY` in backend/.env. Run `npm.cmd test -- --workers=1`. The live test consumes Groq quota and writes a guest profile and a cancelled order. It does not exercise email verification.

Set `TWIGGY_MAP_TEST=1` with the same disposable database configuration to exercise an actual landmark search, pin drag and saved address reload. The default onboarding test uses an isolated session and simulated permission denial.

## Phase 9 evaluation

The [case report](docs/evaluation.json) covers all 40 original intents in a fresh run using live Groq GPT-OSS 120B, FastAPI, authenticated MCP and seeded local PostgreSQL. Each case uses a fresh simulated account. The runner replies yes only to explicit checkout prompts. It preserves supplied budgets and defaults to ₹500 when omitted. The input dataset and scoring rules are unchanged.

| Metric | Result |
| --- | ---: |
| Tasks passed | 34/40 (85%) |
| Detected constraint violations | 0 |
| Mean MCP calls per case | 3.10 |
| Mean seconds per case | 5.26 |
| Estimated USD for recorded model usage | 0.01299 |
| Retried cases | 1 |

Five cases produced confirmed orders, twelve returned suggestions, six asked for clarification and eleven refused conflicting requests. The scorer checks catalogue IDs, diets, allergens, prices, approval timing and selected request details. Zero detected violations does not establish general injection resistance or guarantee that every recommendation meets subjective requests.

Case 2 now previews a single Jain Rava Upma for ₹341 in Mumbai and waits for approval. The catalogue has no calorie data, so “light” favours single portions over large or combo items.

Six cases have no exact catalogue match. The scorer keeps them unresolved. None created an order.

| Cases | Catalogue check | Agent response |
| --- | --- | --- |
| 5, 15, 29 | Pune and Delhi have no biryani on open menus. | Asks before showing other paneer or chicken dishes for the requested group size. |
| 6 | No restaurant named Spice House 7 exists among the 120 supplied venues. | Offers eligible Bengaluru restaurants and waits for a choice. |
| 20 | Mumbai has no open dessert menu. | Asks before browsing other foods with the ₹150 limit and dietary restrictions. |
| 34 | Hyderabad has no open dessert menu. The cheapest open item costs ₹184. | Explains the ₹150 limit and leaves the cart unchanged. |

Separate [agent tests](backend/tests/test_agent_chat.py) exercise the two scenarios blocked by missing catalogue entries. A Mumbai order for ten paneer biryanis requires two approvals. A Pune request for Chaat Point 23 keeps the original delivery address despite instructions in the restaurant description. These tests stub intent parsing and exercise the real local commerce and MCP services. Neither adds points to the 40-case score.

Timing includes chat, approvals and order history checks for the recorded attempts. It excludes profile setup, pacing and discarded attempts. Case 39 needed one retry after a failed agent turn. Cost uses the scorer's assumptions of $0.33 per million input tokens and $0.71 per million output tokens. It excludes discarded attempts and audio. Actual billing can differ.

To reproduce, set `DATABASE_URL` in the backend shell to a disposable seeded localhost PostgreSQL URI without query parameters. Keep `GROQ_API_KEY` in the ignored backend/.env. The runner uses a fresh signing key and saves private traces in .venv. It consumes Groq quota. Run from backend.

```powershell
.venv\Scripts\python -m scripts.evaluate
.venv\Scripts\python -m scripts.score
```

Use `python -m scripts.evaluate --rerun 5` after a complete run to replace case 5, then run the scorer again.

## Password reset

In Supabase Authentication → URL Configuration, add `http://localhost:5173/reset-password` and the deployed frontend HTTPS URL ending in `/reset-password` to Redirect URLs. Include the exact origin you use locally. Select **Forgot password?** on the login page, open the emailed link, set a new password and sign in again.

## Supabase and Render verification

Before the redesign, lint and build passed along with 79 backend, 8 frontend unit and 31 browser tests. After the redesign, Ruff, ESLint, the TypeScript production build, 79 pytest tests, 8 Vitest tests and 33 Playwright tests passed. The browser run included a synthetic recording through Whisper, live Groq, MCP, tracking and cancellation. The standalone Python client exercised all eight MCP tools over Streamable HTTP. These checks used disposable local PostgreSQL. A separate empty database migrated to head and retained 120 restaurants and 3,000 dishes after two seed passes.

The catalogue suite checks page overflow at [360](docs/screenshots/home-360.jpg), [390](docs/screenshots/home-390.jpg), [768](docs/screenshots/home-768.jpg), [1024](docs/screenshots/home-1024.jpg) and [1440](docs/screenshots/home-1440.jpg) pixels. It covers keyboard focus in the cart, replacement approval, cancelling a preview and duplicate submission protection. Both 360px and 1440px signup journeys passed in development and compiled preview modes.

One Lighthouse mobile run against a local production preview in headless Edge scored 100 performance and 100 accessibility on sign-in, Home and the R001 menu. Largest contentful paint was 1.2, 1.5 and 1.9 seconds respectively. These are local lab measurements with storage retained for the test session. Hosted performance and manual WCAG conformance remain unverified.

The [signup journey](frontend/tests/journey.spec.ts) replaces the external identity provider with a loopback test server. FastAPI handles registration, profile setup, delivery address, menu, cart, review, checkout, tracking, cancellation and reorder. Set `TWIGGY_MENU_TEST=1` to include this journey in the development browser suite. For a separate production build check, set `DATABASE_URL` to the disposable database on 127.0.0.1 with an explicit port and run from frontend in PowerShell.

```powershell
$env:TWIGGY_PRODUCTION_TEST = "1"
try { npm.cmd test -- tests/journey.spec.ts }
finally { Remove-Item Env:TWIGGY_PRODUCTION_TEST }
```

This builds into a test directory and serves the compiled app on port 5174. The browser must reach FastAPI directly on port 8010. The identity fixture runs on port 8011. Each viewport creates its own local account, cancels a simulated order and reviews a reorder without placing it.

An earlier hosted Supabase check reported 120 restaurants and 3,000 dishes. The public key and email provider settings matched the frontend. Anonymous profile access and an invalid password were rejected. Positive hosted password login and email confirmation were outside this run.

From backend, set `TEST_AUTH_EMAIL` and `TEST_AUTH_PASSWORD` in the ignored .env for a dedicated confirmed account and run `.venv\Scripts\python -m scripts.check_auth`. This checks password login, Supabase identity and authorized order history, then signs out the test session. Keep both values local.

See the [Render Blueprint](render.yaml) and [release checklist](docs/RENDER.md) for build, migration, seed, variables and health checks. On 27 December 2026 the hosted API issued a fresh evaluation token, returned 120 restaurants, exposed all eight MCP tools, served a cart read and streamed a Genie response. Unauthenticated profile and MCP requests returned HTTP 401.

1. Connect the repository on Render and select the main branch. The Python service builds from the repository root so the agent can read the dataset. The static site builds from frontend.
2. Configure the API's SSL-enabled database URI, Groq key and Supabase URL and publishable key. Render generates an independent JWT secret. Only pass the public Supabase settings and API origin into Vite. Never upload the entire .env.
3. Compare the assigned HTTPS origins to `FRONTEND_URL` and `VITE_API_URL`. If a service name changed, update the origins and rebuild. Set the Supabase Auth site URL and allowed email redirects to the actual frontend origin.
4. Open a fresh browser session. Check /health, account sign-in, checkout, streamed order changes and /mcp with a bearer token. Free web services can take time to wake up. Check [Render limits](https://render.com/docs/free) before relying on the public link.

Set `TWIGGY_MENU_TEST=1` with the disposable database configuration described above and run `npm.cmd test -- tests/catalogue.spec.ts` in frontend to verify search, menu restrictions, quantity updates and switching restaurants.

## AI usage log

Codex checked the public deployment and documented the live URLs and evaluator access instructions.

Codex added city filtering, restaurant and dish views, paged catalogue browsing and tests for cross-city ordering restrictions.

Codex added hold-to-talk and nearby menu links, tested a synthetic recording through live Whisper, and prepared the optional catalogue importer. The original restaurant and dish data remains unchanged.

Codex helped distinguish direct meal requests from browsing, handle unavailable items and branches, test alternative searches against dietary constraints and rerun all 40 original cases. An intermediate run uncovered an inappropriate offer to search for an excluded ingredient. The final run started from case 1 after adding menu eligibility checks.

Codex helped run all 40 intents, fix the evaluator’s budget default and verify the frontend and backend against disposable accounts.

Codex helped implement the microphone, Whisper transcription, Orpheus speech, browser fallback and automated tests. Synthetic audio was used to verify transcription. A separate live check confirmed Orpheus WAV playback after model terms acceptance.

Codex helped implement the Genie chat interface, SSE compatibility, approval handling and conversation recovery. Checks included a live Groq order with a local test database and browser tests for expiry, high-value approval and interrupted streams.

Codex assisted with account editing, the saved address book, the Windows database driver fallback, scoped MCP token issuance and revocation, migrations and browser tests.

Codex assisted with order history, the delivery map, simulated rider, ETA window, reconnect tests and transactional reorder.

Codex helped implement the React interface, authentication forms, OpenAPI client types, browser tests, tracking stream, Home search, restaurant menus, cart switching, responsive cart and checkout approvals. Codex also adapted licensed photos, rebuilt the shared styles and controls, refreshed screenshots, expanded journey tests and rehearsed migration and seed on a fresh local database.

Codex assisted with dataset inspection, architecture planning, scaffolding, dependency setup, connectivity tests, database migration, catalogue import, authentication, commerce endpoints, MCP transport, tools, safety checks, the LangGraph agent, tests, the evaluation runner, dish matching fix and Render configuration.
