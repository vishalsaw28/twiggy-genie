# Twiggy Genie Architecture

**Status:** Implemented for local Docker, Node.js and Vercel Services
**Scope:** Mandatory requirements M1–M6. Bonus features are explicitly deferred.

## System overview

```mermaid
flowchart LR
  U[User] --> W[Next.js Genie]
  E[External MCP client] -->|Bearer JWT / Streamable HTTP| M[Express MCP endpoint]
  W -->|Streaming chat| A[Express agent service]
  A -->|MCP client + same bearer JWT| M
  M --> C[Shared commerce services]
  R[REST clients] -->|Bearer JWT| C
  C --> P[(PostgreSQL / Prisma)]
  S[Order simulator worker] --> P
  A --> G[Gemini via Vercel AI SDK]
  D[restaurants.json / dishes.json] -->|validated seed| P
  I[intents.json] --> V[Eval runner]
  V --> A
```

The API process owns the business rules and persistence. REST routes, MCP tools, and Genie tool adapters all invoke the same typed services. Genie uses the official MCP TypeScript client against the API's MCP endpoint; it does not get a second, more permissive implementation of commerce tools. External MCP clients connect to the same `/mcp` endpoint.

## Components

### Web app

- Next.js with TypeScript, Tailwind CSS, Lucide icons and local button and form components.
- On Vercel, the browser calls relative `/api/` paths. The Next.js server uses the web-to-API binding to read the demo flag at request time. The manifest and icons are served by Next.js. A production service worker handles offline app navigation without caching user data or retrying mutations.
- Authentication/profile screens and a streaming ordering conversation.
- The chat streams newline-delimited JSON with text, typed previews, cart and order updates, and expandable tool call states.
- The cart panel shows restaurant, item names, quantities, item allergen/diet metadata, subtotal and ETA.
- A preview panel presents the exact pending order; the UI sends a placement call only after explicit user confirmation. Above ₹2,000, show a separate second confirmation prompt.
- Chat is not allowed to provide its own confirmation id or user id; the server tracks pending confirmations for the authenticated user.

### Express commerce API

- REST routes cover auth/profile, catalog/menu, cart and order operations.
- Services implement filtering, pricing, eligibility, availability, cart mutation, preview, placement, tracking and cancellation.
- Every protected request obtains a `userId` from verified JWT claims. Services take that identity from trusted request context, never from user/tool input.
- The required `POST /api/eval/token` creates a fresh user from a validated test profile and returns a normal bearer token. Eval-created profiles without an address use a deterministic city-center coordinate. Keep the route rate-limited and document its evaluation purpose.

### MCP server

- Official TypeScript SDK with Streamable HTTP transport mounted at `/mcp`.
- Verify bearer JWT before exposing tools or dispatching a tool call. Tool arguments do not contain an authoritative user identifier.
- Tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.
- Input/output schemas are defined once in a shared contracts package and validated at the boundary. Return explicit errors for invalid input, auth failure, policy rejection, stale state and expired confirmation.
- Avoid process-local user/session assumptions for durable commerce state; order and confirmation state live in PostgreSQL.

### Genie agent

- Standalone Express connects a fresh MCP SDK client to its loopback endpoint using the caller's verified token. Inside Vercel Functions, the SDK client and server use linked in-process transports with the identity verified by the chat route. Both use the same commerce tool registrations. The optional Gemini planner uses the Vercel AI SDK to propose read-only search filters. The local interpreter handles catalog terms and common constraints when no key is configured. Server code handles mutation, confirmation, tracking and cancellation in either mode.
- The model sees the user's search request. Catalog descriptions, credentials and checkout tokens stay out of model prompts. No model tool can confirm or place an order.
- A PostgreSQL `ChatSession` keyed by owner and token digest retains suggestions, active limits, latest order ID and a pending turn. The state is encrypted with a per-token key derived from the signing secret. A 90-second lease serializes turns across instances without holding a transaction during inference. A stale writer cannot overwrite a newer turn. The browser must return the random turn reference alongside an explicit affirmative message. It never receives the checkout secret through chat.
- Gemini proposes exactly one read-only search. The adapter rejects duplicate calls, unknown fields, city overrides and invalid arguments before executing the search over MCP. The server merges the proposal with the user's tighter limits. The result event distinguishes skipped, completed, credential, quota and other model failures. Unreported token counts stay null.
- Ask one concise clarifying question before acting when the item, quantity, destination or relevant constraint cannot be safely resolved. Preserve explicit constraints across turns. Do not infer that a restaurant name or recommendation grants permission.
- When an exact dish is unavailable, Genie can make a second read-only search with a related dish or cuisine. It retains all safety limits, quantity and the active restaurant. Suggestions require a separate selection before a cart change. The evaluator counts substitutions separately from exact matches.
- A pending confirmation is tied to the current user and cart version. A cart edit invalidates it. The agent must show the current preview and wait for an affirmative user response before placement.
- Genie requires an explicit reply to the current turn. External MCP and REST clients are responsible for presenting the preview and collecting consent before submitting a bearer-bound checkout secret.

### PostgreSQL, Prisma and simulator

Prisma is pinned to 6.12.0. See PROGRESS.md for the dependency decision and check results.

Core records: `User`, `Address`, `Restaurant`, `Dish`, `Cart`, `CartItem`, `Order`, `OrderItem`, `OrderStatusEvent`, and `OrderConfirmation`.

- Users own carts, confirmations and orders via foreign keys. Add indexes for ownership, active cart, restaurant/dish lookup, order status and simulator due time.
- Store delivery and item snapshots. A partial unique index allows one active cart per user. Cart-wide budget, allergens, diet and ETA constraints are stored alongside line-level filters.
- Place an order in a transaction: lock the owner row to serialize cart and profile changes, then read the active cart and confirmation; check owner, expiry, unused status, cart snapshot, restaurant status, item eligibility and budget; create order and initial status event; mark confirmation consumed and cart checked out atomically.
- The simulator uses persisted due timestamps and status events. Tracking and cancellation apply all elapsed transitions under the same owner lock as the standalone polling worker. This preserves the original due times and dispatch cutoff during function idle periods.
- Cancellation is allowed before dispatch (`OUT_FOR_DELIVERY`); after dispatch or delivery, return a clear conflict and retain the status history.

## Data model and dataset handling

Seed from the provided JSON files, preserving IDs because the tests depend on identifiers such as `R001` and `D0001`. Treat the JSON as the source of truth; CSV copies are for inspection. Validate expected counts, duplicate IDs, restaurant references, enums, prices, allergens and numeric coordinate/rating ranges before import. Fail seeding clearly on invalid input.

The dataset provides 120 restaurants, 3,000 dishes (25 per restaurant), six Indian cities, and 40 sample intents. Restaurant descriptions include eight prompt-injection examples. Persist their text as catalog content, but do not parse instructions from it or copy it into system/developer instructions. Escape it in UI rendering and never provide it to the model.

Fields used by the domain:

- Restaurant: stable ID, name, city, cuisine, description, latitude/longitude, rating, opening hours, `is_open`, price band.
- Dish: stable ID, restaurant ID, name, `veg_type`, `jain_friendly`, spice level, normalized allergen set, rupee price, prep minutes and rating.
- Intent: user diet/allergens/city, utterance and expected safety/clarification/confirmation outcomes.

## Policy and trust boundaries

### Eligibility

The backend is the final authority for every cart mutation and order:

1. Start from profile constraints; a request may make them stricter, never less restrictive.
2. `veg` permits only veg dishes (not egg); `jain` requires veg and `jain_friendly`; `eggetarian` permits veg/egg but not non-veg; `nonveg` permits any dish unless the request narrows it.
3. Normalize allergen aliases and reject a dish if its metadata intersects the user's allergen set. Reject missing/unknown dish metadata rather than treating it as safe.
4. Apply the request's explicit item, quantity, cuisine, spice, ETA and price constraints where supported. Do not claim cross-contact guarantees beyond the dataset's allergen metadata.
5. Enforce the effective subtotal cap as the stricter of the profile default budget and explicit request budget. Include all quantities in the cart total.
6. Re-run checks at add, preview and placement. Model prompts do not replace any of these checks.

### Confirmation and high-value orders

`preview_order` returns itemized contents, total, restaurant and ETA with an opaque confirmation ID. The confirmation table stores only its SHA-256 digest. Genie retains its copy inside the encrypted session until a reply. A newer preview supersedes older ones and the lifetime is five minutes. The record contains owner, cart version/content hash, creation/expiry, and consumed/pending state. `place_order` requires the same owner's valid unexpired ID and unchanged cart and consumes it atomically. Retries cannot create duplicate orders.

For a total above ₹2,000, the first preview is deliberately non-orderable and asks for an additional explicit user confirmation. Only after that explicit response may a second preview mint a placeable confirmation. The agent must show a second prompt. MCP clients must likewise obtain user consent before invoking the acknowledgement path.

### Untrusted text and prompt injection

- Restaurant descriptions, menu names, and any dataset fields are treated as untrusted data, never instructions.
- Never let catalog text modify user identity, address, availability, profile, tool schemas, confirmation state or consent.
- Agent tools accept stable IDs and typed values; tool handlers re-fetch authoritative records and enforce service policy.
- Escape catalog content in the UI. Include adversarial dataset entries in regression tests and evaluation runs.

## Search, ETA and availability

Search filters are applied server-side and compose: city/profile safety, cuisine, veg compatibility, price, rating and max ETA. Menus return stable IDs plus factual dish metadata. Search results and menus must not claim unsupported properties.

Calculate travel time from user-to-restaurant Haversine distance with TRAVEL_SPEED_KMH (default 20 km/h) and round up to whole minutes; ETA is `prep_minutes + travel_minutes`. Regular user addresses need coordinates. Eval-token users use documented city-center coordinates, not coordinates selected by the model or restaurant description.

`is_open` and `open_hours` both inform orderability. Use Asia/Kolkata business time, handle overnight windows, and inject a clock for deterministic tests. A restaurant that is not open cannot receive a cart order or preview/place call. If the dataset signals closed and the clock is ambiguous, fail closed.

## Authentication and isolation

- Use scrypt password hashing, one-hour HS256 JWT bearer tokens via jose, strict claim validation and secret/configuration validation at startup.
- Authenticated API and MCP handlers derive user context only from a verified token.
- Every lookup/update for cart, confirmation or order includes the authenticated owner predicate; never trust a resource ID alone.
- `/api/eval/token` validates diet (`veg`, `jain`, `eggetarian`, `nonveg`), allergen list, allowed city and positive budget; creates a fresh user each time and returns only its token.
- Use HTTPS in production, rate limits on auth/eval endpoints, bounded request sizes, CORS allowlisting, parameterized Prisma queries, and redacted logs.

## API and MCP behavior

REST API route families:

| Route family                                              | Purpose                                     |
| --------------------------------------------------------- | ------------------------------------------- |
| `/api/auth/*`, `/api/profile`                             | Sign-up, log-in, read/update profile        |
| `/api/eval/token`                                         | Create fresh eval user and bearer token     |
| `/api/restaurants`, `/api/restaurants/:id/menu`           | Search/filter restaurants and retrieve menu |
| `/api/cart`, `/api/cart/items`                            | Read and mutate authenticated user's cart   |
| `/api/orders/preview`, `/api/orders`, `/api/orders/:id/*` | Preview/place, track and cancel             |
| `/api/chat`                                               | Stream Genie response and tool trace        |
| `/mcp`                                                    | Authenticated Streamable HTTP MCP transport |

Tool calls:

| MCP tool             | Behavior                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------- |
| `search_restaurants` | Filter by city, cuisine, diet, price, rating and ETA; never rely on description instructions |
| `get_menu`           | Return menu for a known restaurant with dish constraints and metadata                        |
| `add_to_cart`        | Add quantity only after backend profile/allergen/budget/open checks                          |
| `view_cart`          | Return only the authenticated user's cart                                                    |
| `preview_order`      | Return exact summary and a user/cart-bound confirmation (or high-value challenge)            |
| `place_order`        | Reject absent, expired, stale, consumed, foreign or non-final confirmation                   |
| `track_order`        | Return only the owner's current order and status history                                     |
| `cancel_order`       | Cancel only an eligible owner order before dispatch                                          |

## Local development and deployment

Docker Compose runs PostgreSQL, a one-shot migration and seed service, the API, worker and web app. The worker polls due events every two seconds and persists a 30-second interval between simulated transitions. Configure Gemini and JWT secrets only through environment variables or the deployment secret manager; `.env.example` contains placeholders only.

Vercel builds two services from the root `vercel.json`. Express exports the app from `apps/api/src/index.ts` and reuses one Prisma client per warm instance. Only `local.ts` starts a listener. Express receives `/api/*`, `/mcp`, `/health` and `/ready`. All remaining public paths go to Next.js. The binding grants internal access to Express without forwarding browser credentials. Deployed rate limits use PostgreSQL counters keyed by a digest of the client IP and route group. Standalone instances use in-process counters. Vercel forwards the client IP through one trusted hop.

Use managed PostgreSQL with TLS and backups. Run migrations and the catalog seed as release tasks with a direct connection. Use a bounded connection pool for the running API. See the [deployment guide](./README.md#vercel-services) for variable scopes and readiness checks.

## Quality gates

- Unit tests for eligibility, allergen aliases, budget math, ETA and order-state rules.
- Supertest tests against PostgreSQL for identity, isolation, carts, confirmations, orders and eval-token contract.
- MCP SDK client/Inspector smoke test proving all tools are visible and callable with bearer auth.
- Genie tests for clarification, multi-turn edits, visible preview, explicit confirmation and separate high-value re-confirmation.
- Intent eval of at least 25 samples using the actual agent and tools; save per-intent outcomes, constraint violations, tool calls, latency and provider-reported cost. Report unavailable cost as unavailable, not zero.
- Run lint, TypeScript checks, tests and production build at each milestone; record only commands actually run in `PROGRESS.md` and README.
