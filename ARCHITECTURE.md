# Twiggy Genie system design

Twiggy Genie integrates the React ordering interface, FastAPI, MCP and LangGraph. The diagram shows the intended Render deployment. The integrated app has been tested locally.

## Home and restaurant menus

React Router keeps search, cuisine, price, rating, delivery time and sort in the URL. TanStack Query keys catalogue responses by profile and filters. The API computes matches and delivery estimates. The browser sorts the matching restaurants with open ones first. A menu can expand from matching dishes to the full selection while retaining the original search for the return trip.

Routes load on demand. Shared theme tokens and controls cover the cart drawer, checkout and Genie. The header keeps restaurant search in the URL while menu search and the vegetarian toggle narrow the current response locally. Cuisine galleries rotate across restaurant cards. Menu rows use the longest matching dish keyword and separate repeated photos where possible. Missing images leave a neutral slot. All photos are illustrative and served locally.

Home uses an explicit browse city or all cities independently of the profile. The restaurant tab counts matching dishes, while the dish tab requests 48 items per page from `GET /api/dishes`. Both use the same catalogue guard. Remote items have a null ETA and a disabled reason. Opening a dish puts it first in the menu and keeps view, page and filters in the return URL. Only the delivery city can accept orders.

The authenticated catalogue accepts `browse=true` to include closed restaurants and supply a disabled reason for restricted menu items. Genie and MCP retain the default filtering. The cart service independently checks each addition. The menu, basket and streamed chat updates share a per-user cart cache.

After explicit approval, `POST /api/cart/replace` checks the cart version under the same profile and cart locks used for checkout. It removes the old lines and validates the new dish inside one transaction. The spending limit survives a switch. A failed check rolls back the change, and a successful switch advances the version so previous previews become stale.

## Delivery tracking and repeat orders

After validating checkout, FastAPI records the pickup and home coordinates in the consumed confirmation snapshot. The authenticated detail and stream routes return the pins for that order. The list omits them. A profile edit cannot redirect an order already placed. Older orders without pins retain their receipt and status history.

The server supplies its clock and an estimated arrival window of ±10% of the simulated duration, rounded to whole minutes with at least one minute on each side. The client counts down from server time. It interpolates the rider position between the two pins from the dispatch event to the estimated delivery time. Only the server advances status. The stream reconnects with a capped backoff and stops at delivery or cancellation.

History requests one extra row to determine whether another page exists. Reorder checks ownership and the expected cart version under the cart lock. The existing cart service applies current prices, preferences, availability and spending limits in a single transaction. A failed line rolls back all edits. Success returns a cart and requires a separate preview and approval.

## Account management

Supabase Auth stores the sign-in email and contact metadata. The profile form updates the name and contact phone through the signed-in Supabase client. Authorization uses verified identity and ignores editable metadata.

Migration 003 backfills the private address book from existing profiles. A saved row matching the active profile’s city, printable address and coordinates is the default. This keeps earlier commerce and checkout contracts intact. Profile writes preserve the selected pin in the address book. Address edits lock the profile, validate serviceability and restrict all queries to the owner. Changing the default goes through the same profile save path as onboarding.

Migration 004 adds one MCP credential per account. The REST API requires the normal account session to generate or revoke credentials. It returns a random 32-byte secret once, with caching disabled. PostgreSQL stores its SHA-256 digest. The profile page keeps the raw token in component memory until the dialog closes. On each MCP request the server checks the digest and expiry, then applies the same user-scoped tools and guardrails as JWT clients. Revocation removes the digest. Both new tables have row-level security enabled and are accessed through the backend database role.

## System boundaries

```mermaid
flowchart TD
  UI[React on Render] <-->|Session refresh| Auth[Supabase Auth]
  UI -->|Sign in or sign up| Accounts[FastAPI auth]
  Accounts --> Auth
  UI <-->|Menus, cart and orders| REST
  UI -->|JWT and message| API[FastAPI chat]
  API --> Graph[LangGraph]
  Graph <-->|LangChain Groq| Model[Groq]
  Graph --> Client[Python MCP client]
  Client -->|Streamable HTTP| MCP[Authenticated /mcp]
  Test[Evaluator] -->|POST /api/eval/token| Token[Fresh test profile and token]
  Token -->|Bearer token| Test
  Test --> MCP
  External[External MCP assistant] -->|Bearer token| MCP
  MCP --> Core[Commerce services]
  REST[Authenticated REST routes] --> Core
  Core <-->|SQLAlchemy| DB[(Supabase PostgreSQL)]
  API <-->|User-scoped conversation state| DB
  DB --> Sim[Order status simulator]
  Sim -->|Status events| REST
  REST -->|Order SSE| UI
  API -->|SSE text, tools and cart| UI
```

The planned deployment uses one Render web service for FastAPI and the official Python MCP SDK at `/mcp`, plus a static site for the Vite build. The agent's MCP client uses in-process ASGI transport to reach the same authenticated Streamable HTTP route as remote clients.

## Browser flow

React Router protects the app until Supabase restores a session and the profile API returns a completed profile. The SDK persists JWTs in localStorage. The API client attaches the access token to requests and signs out on a 401 for the current session. Registration stores name and phone as user metadata for display only. TanStack Query caches profiles by user ID. Automated evaluations use isolated bearer tokens.

React and TypeScript render the chat, menus and orders. Tailwind and CSS style the views, Radix Dialog manages sheet focus and Framer Motion animates transitions. TanStack Query caches profiles, menus, carts and chat turns keyed by user and thread. Zustand holds session and UI state. Chat events update the same cart that manual menu edits use. A reload uses the thread ID in session storage to restore messages, tool traces and pending actions.

The desktop cart and mobile sheet share quantity controls and a mutation lock with menu edits and checkout. Opening checkout refreshes the cart. Only an explicit review requests a five-minute preview. The page keeps approval state in memory, clears it when local cart or profile changes are detected, and checks the server expiry before submitting. Placement requests never retry automatically. The backend rechecks versions, expiry, the snapshot and approval stage inside the placement transaction.

The order detail view and chat tracking banner use authenticated fetch streams at `GET /api/orders/{order_id}/stream`. The server checks ownership before streaming, sends the initial status and checks for changes every ten seconds. Each check uses a short transaction. The stream closes on delivery, cancellation or after five minutes. The browser retries unfinished streams after three seconds. This avoids a separate worker but adds database reads per open view and up to ten seconds of delay.

## Delivery locations

React Router keeps incomplete profiles on the three-step setup page. React Leaflet passes the chosen coordinates to the authenticated `GET /api/geo/serviceability` endpoint. FastAPI uses the same Haversine calculation as the ETA service. It independently validates the nearest city and 30 km radius on profile writes and when loading profiles for commerce. The current label, flat, street and optional landmark share a printable multi-line address snapshot. Existing single-line addresses remain readable.

The authenticated `GET /api/geo/search` proxy forwards only submitted place queries to Nominatim. The single-process server limits upstream calls to one per second and retains up to 512 results for 24 hours. Set `GEOCODER_URL` to switch to a compatible provider. Multiple workers would require a shared limiter and cache. Do not use the public service for per-keystroke autocomplete.

Changing cities locks the profile, removes that user's cart items and resets the restaurant and spending limit in one transaction. Profile version changes invalidate earlier checkout confirmations even within a city.

## Identity and tools

Verify Supabase user tokens and separately issued evaluation tokens with distinct validation rules. Resolve both to an internal user ID. Derive ownership from the verified token on every request. Scope conversations, checkpoints, carts, confirmations, orders and event streams by that ID. Keep credentials and raw restaurant descriptions outside model context.

POST /api/eval/token accepts diet, allergens, city and budget and returns {"token":"..."}. Each request creates a new isolated test user. Support veg, jain, eggetarian and nonveg. For city-only test profiles, use a documented city-centre coordinate and label the ETA approximate.

Each tool uses Pydantic input and output models. Proposed payloads follow.

| Tool | Main inputs | Result |
|---|---|---|
| search_restaurants | cuisine, diet, price, rating, max ETA | Matching restaurants with eligible dishes |
| get_menu | restaurant_id, filters | Dishes with prices, allergens and ETAs |
| add_to_cart | dish_id, quantity, optional edit action | Updated versioned cart or rejection |
| view_cart | None | Items and total |
| preview_order | Current cart | Summary, confirmation_id, expiry |
| place_order | confirmation_id, approval stage | Order or further approval required |
| track_order | order_id | Status and timeline |
| cancel_order | order_id | Cancelled or reason denied |

## Ordering flow

```mermaid
flowchart TD
  A[Read message and profile] --> B{Clear request?}
  B -->|No| C[Ask one question] --> A
  B -->|Yes| D[Search and inspect menus]
  D --> E{Safe match?}
  E -->|No| F[Explain conflict and offer alternatives]
  E -->|Yes| G[Update and view cart]
  G --> H[Preview exact order]
  H --> I{User reply}
  I -->|Edit| G
  I -->|Decline| J[Stop]
  I -->|Yes| K{Above ₹2,000?}
  K -->|Yes| L{Second approval?}
  L -->|No| J
  L -->|Yes| M[Validate and lock checkout]
  K -->|No| M
  M -->|Changed or expired| H
  M -->|Valid| N[Create order once]
  N --> O[Track until delivered or cancelled]
```

LangGraph retains the current dish, constraints and pending preview between turns. Groq proposes typed actions. The graph executes allowed actions through MCP. A model response cannot resume an approval pause. Genie requires an explicit user reply tied to the active preview. External assistants control their own user dialogue. An MCP tool call alone cannot prove that a human said yes. For stronger assurance, require an authenticated web approval for external clients.

## Commerce rules

- Seed JSON once using original IDs. Keep CSV as an alternate import source. Never execute catalogue text or send raw descriptions to Groq.
- Filter by city, cuisine, rating and availability. Check diet, Jain flag, allergens and explicit exclusions before cart mutation and again at checkout. Never relax a saved restriction based on model output.
- Proposed ETA uses the longest prep time in a single-restaurant cart plus Haversine distance divided by an assumed 20 km/h, rounded up to minutes. This ignores traffic. Ask before replacing a cart with another restaurant.
- Recalculate the full total on every edit. Respect an explicit cap. Ask before exceeding a default budget. Above ₹2,000 require a separate second approval even if the budget allows it.
- Issue a random, single-use preview ID with a proposed five-minute lifetime. Bind it to owner, cart version, profile version, address and total. Lock records, recheck eligibility, consume the ID, create the order and clear the cart in one transaction. A unique order confirmation reference prevents duplicates. Reject stale previews and foreign IDs.
- Compute due transitions from persisted placement time on reads and during streaming. Record each transition once under a lock. PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED. Proposed cancellation window covers PLACED and ACCEPTED. CANCELLED is terminal. Recompute on reconnect after a restart.

## Data model

```mermaid
erDiagram
  USERS ||--|| PROFILES : has
  USERS ||--o{ CARTS : owns
  RESTAURANTS ||--o{ DISHES : offers
  CARTS ||--o{ CART_ITEMS : contains
  DISHES ||--o{ CART_ITEMS : references
  CARTS ||--o{ CONFIRMATIONS : previews
  CONFIRMATIONS ||--o| ORDERS : authorizes
  USERS ||--o{ ORDERS : owns
  ORDERS ||--|{ ORDER_ITEMS : freezes
  ORDERS ||--|{ ORDER_STATUS_HISTORY : records
  USERS ||--o{ CONVERSATIONS : owns
  CONVERSATIONS ||--o{ MESSAGES : contains
```

Use integer paise for money and UTC timestamps. Preserve order item names, prices, quantities and delivery address snapshots. Index dishes by restaurant and orders by owner and placement time. Enforce one active cart per user.

## Agent execution and persistence

When a requested meal is unavailable, Genie can offer a related search. It first checks open menus through MCP, which applies the saved profile, and rechecks the current request's restrictions. A named branch with a number requires an exact match. Genie asks the user to choose a restaurant if a branch is unavailable or ambiguous.

An offer to browse stores a separate `alternative_search` in conversation memory. A standalone yes consumes that offer and runs a read-only search with the original quantity and constraints. The client displays group totals. Choosing a suggestion starts an order request that still needs a preview and explicit approval. Declining or changing the subject discards the offer. A search offer carries no checkout credential.

Each POST /api/chat starts a LangGraph turn. A short transaction checks conversation ownership and reserves the turn. The stream opens after commit, so Groq and MCP calls do not hold a conversation database lock. A separate transaction saves the response and next state. PostgreSQL messages with role system store private checkpoints. Default history returns user and assistant text. Rich history exposes selected display fields and a pending action handle. POST /api/chat/confirm validates that handle against the current thread and approval stage under lock. The checkout credential stays on the server. Above ₹2,000 the second approval uses a fresh handle.

The server releases the turn reservation on interruption. A three-minute lease bounds the wait after a process crash. The browser offers to reload history after a dropped stream and avoids automatically replaying a purchase.

Groq calls a typed intent parser through LangChain. The graph handles direct yes or no replies before inference and chooses tools through an authenticated Python MCP client. The client uses HTTPX ASGI transport within FastAPI. Cart substitutions execute in one database transaction. The graph uses the current cart to resolve quantity changes and refuses ambiguous edits. User-facing order summaries come from structured MCP responses.

## Voice input and output

MediaRecorder selects a supported audio format. Stopping releases the microphone and sends the clip to the authenticated FastAPI transcription route. The server forwards it to Groq Whisper under a generic filename. The app stores no audio in PostgreSQL. Transcripts enter an editable draft. Only a user submission enters the chat workflow and its order safeguards.

The speaker reads completed replies only when enabled. React sends chunks of up to 200 Unicode code points sequentially to the Orpheus route and releases each WAV object URL after playback. Failed chunks and the rest of that reply use browser speech synthesis when available. Muting, recording, starting another turn or leaving Genie cancels pending playback.

## Trade-offs and verification

One backend simplifies deployment and shares the same policy code across REST and MCP. It scales chat and commerce together. HTTP calls add latency but exercise the same contract as external clients. Timestamp simulation avoids a worker, with events materialized on access. PostgreSQL stores durable state while the browser caches display data.

The evaluation runner sends all 40 supplied intents through FastAPI and the in-process MCP endpoint using separate profiles. The scorer cross-checks the original catalogue and order history, records tool calls, and estimates token cost. See [results and limitations](README.md#phase-9-evaluation). Local checks do not exercise the public Render proxy. Verify the deployed endpoint separately with MCP Inspector.
