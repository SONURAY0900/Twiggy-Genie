# Twiggy Genie system design

Phase 7 implements the backend, MCP server and chat agent. The React ordering interface, automatic tracking pushes and public deployment remain planned.

## System boundaries

```mermaid
flowchart TD
  UI[React on Render] <-->|Sign in| Auth[Supabase Auth]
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
  Sim -->|Status events| API
  API -->|SSE text, tools, cart and tracking| UI
```

Run FastAPI and the official Python MCP SDK in one Render web service. Mount Streamable HTTP exactly at /mcp. The React, TypeScript and Vite app runs on a Render static site. Tailwind and shadcn/ui style the views, Framer Motion handles transitions and Zustand caches the latest server state. Reconnects reload the cart and order from the server.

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

Each POST /api/chat starts a LangGraph turn. A short transaction checks conversation ownership and reserves the turn. The stream opens after commit, so Groq and MCP calls do not hold a conversation database lock. A separate transaction saves the response and next state. PostgreSQL messages with role system store private checkpoints. The history API returns only user and assistant text. Interrupted turns can leave a busy marker for up to three minutes. Check order status before retrying a disconnected checkout.

Groq calls a typed intent parser through LangChain. The graph handles direct yes or no replies before inference and chooses tools through an authenticated Python MCP client. The client uses HTTPX ASGI transport within FastAPI. Cart substitutions execute in one database transaction. The graph uses the current cart to resolve quantity changes and refuses ambiguous edits. User-facing order summaries come from structured MCP responses.

## Trade-offs and verification

One backend simplifies deployment and shares the same policy code across REST and MCP. It scales chat and commerce together. HTTP calls add latency but exercise the same contract as external clients. Timestamp simulation avoids a worker, with events materialized on access. PostgreSQL stores durable state while the browser caches display data.

GitHub Actions should run Pytest for policy and transaction tests and Playwright for sign-in, cart edits, confirmation and tracking. Run all 40 supplied intents with fresh profiles through Genie and the actual MCP endpoint. Report success, constraint violations, average tool calls, latency and cost. Test MCP independently for forged, expired, reused and cross-user confirmations, concurrent submissions and injection attempts. Validate the deployed endpoint with MCP Inspector. No results have been measured yet.
