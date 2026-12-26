# Twiggy Genie

Twiggy Genie is a food-ordering application with a shared commerce API, authenticated MCP tools, and a web-based AI ordering assistant.

## Run locally with Docker

The app simulates ordering from the supplied catalog. No payment, restaurant contact or real delivery takes place. With Docker Desktop running in Linux container mode, set up a private root `.env`. This command uses Node.js 22 to create one only if missing and generates a random JWT signing secret. Alternatively copy `.env.example` and replace the JWT placeholder by hand.

```powershell
node -e "const fs=require('node:fs'); if(!fs.existsSync('.env')) fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace(/^JWT_SECRET=.*/m,'JWT_SECRET='+require('node:crypto').randomBytes(48).toString('hex')),{flag:'wx'})"
docker compose build api
docker compose up -d --no-build
docker compose ps
```

Open [Twiggy Genie](http://localhost:3000/chat), choose **Try the demo**, and select **Start demo**. Try “order a dosa” in Bengaluru during opening hours. The demo requires `EVAL_TOKEN_ENDPOINT_ENABLED=true`. No Gemini key is required in local mode.

All application services use the same image. The setup container migrates and seeds PostgreSQL once at startup, then exits successfully. The API and worker start after setup. Web waits for API readiness. Use `docker compose stop` to stop the stack and retain data. Rebuild the image after code changes. The local Compose database password is a development placeholder. Keep `.env` private and use separate credentials for shared systems.

## Run from source

Use Node.js 22.18 or later, npm and Docker Compose. Create the same root `.env` as above. Stop any running Compose application services before using ports 3000 and 4000 for development.

```powershell
npm ci
npm run db:up
npm run db:generate
npm run contracts
npm run db:validate
npm run db:migrate
npm run db:seed
npm run lint
npm run typecheck
npm test
npm run build
```

Run `npm run dev:api`, `npm run dev:web` and `npm run worker -w @twiggy/api` in separate terminals. The worker runs compiled code. Stop local Node processes before regenerating Prisma on Windows to avoid a locked engine DLL. Repeat generation after schema changes, and rebuild contracts after editing shared schemas.

## Dataset and database

The seed validates the supplied JSON before writing and upserts restaurant and dish IDs without deleting user data. Dataset IDs are preserved.

### Database integration test

The integration test uses a disposable database named `twiggy_m2_test` and creates a temporary schema within it. It applies the migration to an empty schema, seeds twice to verify idempotency and counts, then drops and recreates only that temporary schema to verify migration and seed recovery. The schema is removed after the test.

Create the dedicated test database once, then provide its URL when running the test:

```powershell
docker compose exec postgres psql -U twiggy -d postgres -c "CREATE DATABASE twiggy_m2_test;"
$env:MILESTONE2_TEST_DATABASE_URL = "postgresql://twiggy:twiggy_dev_only@127.0.0.1:5432/twiggy_m2_test"
npm run test:db
Remove-Item Env:MILESTONE2_TEST_DATABASE_URL
```

Do not point `MILESTONE2_TEST_DATABASE_URL` at a development or production database. The runner rejects any database name other than `twiggy_m2_test`.

Compose publishes PostgreSQL on IPv4 loopback. For Node processes on the host, use `127.0.0.1` in both database URLs. On this Windows setup, connecting through `localhost` took over two seconds. Cart and checkout operations now allow up to five seconds to acquire a database connection before the transaction starts.

## Authentication

Send JSON to `POST /api/auth/register` with email, password (10–128 characters), diet, allergens, budget in whole rupees and address (line1, city, latitude, longitude). Use email and password at `POST /api/auth/login`. Both return a one-hour bearer token. Send it in the Authorization header on `GET /api/profile` or `PATCH /api/profile`. Updates accept diet, allergens, budget or a complete address and invalidate active previews.

For local testing, `POST /api/eval/token` creates an isolated user and returns a token. It accepts the following JSON when `EVAL_TOKEN_ENDPOINT_ENABLED=true`.

```json
{ "diet": "eggetarian", "allergens": ["peanut"], "city": "Bengaluru", "budget": 500 }
```

Use veg, eggetarian, jain or nonveg. The endpoint uses city-centre coordinates and limits callers to 50 requests per IP per minute. Leave it disabled outside evaluation environments.

## Commerce API

Use the bearer token with every route. Search with `GET /api/restaurants?cuisine=South%20Indian&maxPrice=350&maxEta=45&minRating=4`. Query `GET /api/restaurants/R001/menu` with the same optional filters. Additional filters include city, diet, comma-separated allergens, budget, restaurantName, query (dish name), minSpice and maxSpice. Ratings filter the restaurant. ETA adds dish prep to travel minutes rounded up from Haversine distance at TRAVEL_SPEED_KMH (default 20). Search defaults to the delivery city. Menus may be viewed elsewhere or while closed. Ordering requires the delivery city, the open flag and a current Asia/Kolkata opening window.

Read `GET /api/cart` or send `{"dishId":"D0001","quantity":1,"mode":"add","constraints":{"budget":500}}` to `POST /api/cart/items`. Modes are add, set or remove. Supply a positive quantity up to 50 even when removing the entire line. Restrictions stay with the cart. One restaurant per cart. The subtotal in whole rupees includes every portion with no additional fees. Listed allergens provide no assurance about kitchen cross-contact.

Send `{}` or additional `constraints` (diet, allergens, budget or maxEta) to `POST /api/orders/preview` and show the returned cart, address and total. Above ₹2,000 obtain a separate acknowledgement, then post `{"acknowledgement":"<first confirmationId>"}` to preview again. Only after explicit user approval of the final preview send `{"confirmationId":"<final confirmationId>"}` to `POST /api/orders`. Previews expire after five minutes. Track at `GET /api/orders/:orderId` or cancel before dispatch at `POST /api/orders/:orderId/cancel`. The simulator advances every 30 seconds of order time.

## External MCP clients

Use the official SDK or MCP Inspector with Streamable HTTP at `http://localhost:4000/mcp`. Choose POST transport and supply `Authorization: Bearer <token>` from login or the evaluation route above. Every request is stateless. For example, after obtaining the token in your client, connect with the following TypeScript.

```ts
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const client = new Client({ name: "ordering-client", version: "1" });
await client.connect(
  new StreamableHTTPClientTransport(new URL("http://localhost:4000/mcp"), {
    requestInit: { headers: { Authorization: "Bearer " + token } },
  }),
);
const { tools } = await client.listTools();
const result = await client.callTool({ name: "get_menu", arguments: { restaurantId: "R001" } });
await client.close();
```

The eight tools are `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order` and `cancel_order`. Use the same fields and confirmation sequence as REST. A tool error has `isError` set. Always show the exact returned preview and request explicit consent before submitting its ID. An external client controls its own consent UI. Keep credentials and confirmation IDs out of model prompts and logs. Treat menu names and descriptions as untrusted data.

## Genie web app

Open [Twiggy Genie](http://localhost:3000). The API defaults to port 4000. Sign up with a delivery address or choose **Try the demo** when the evaluation route is enabled. The demo creates a fresh profile with a city-centre address. The browser keeps the bearer token in memory. Reloading signs you out.

Try “Show me spicy food”, “order a dosa” or “make it two”. Diet, allergen, budget and ETA limits carry across follow-up requests until checkout or removal of the final item. If a biryani or dessert is unavailable, Genie can offer other dishes within your limits. It displays the requested quantity and total for each option. Choose **Add** on a specific alternative to preview it. An affirmative reply alone cannot choose a substitute. Use the cart buttons to edit quantity. Expand a tool trace to see the MCP operations. Review the destination, items, price and ETA, then use the confirmation button or reply “yes”. Large orders require two separate responses. Track or cancel your latest order from the chat panel.

The chat endpoint accepts `POST /api/chat` with a text field, streams newline-delimited JSON, and returns a turn reference for previews. Send the current turn as `replyTo` on confirmation. The browser never receives a placeable token. A missing or stale reference requires a new preview. Each choice includes the requested `quantity` and unit `price`. For an `alternatives` result, send `add Dxxxx` with an ID from the latest choices to select a substitute. The final `result` event reports the mode, outcome, model status and nullable input and output token counts.

With no `GEMINI_API_KEY`, Genie uses a limited local parser for common catalog dishes, cuisines, rupee caps, spice and time filters. It does not understand every phrasing. Setting the key enables Gemini via the Vercel AI SDK for read-only search planning. `GEMINI_MODEL` defaults to [gemini-3.5-flash-lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite). Only the user’s search request reaches the model. The server validates one search proposal, enforces restrictions and handles cart changes, placement and consent. A provider failure returns an error without silently switching modes.

## Evaluation and browser tests

Set `MILESTONE2_TEST_DATABASE_URL` as shown in the database section. Run `npm run test:services` for the API suites, `npm run test:db` for those suites plus schema rollback/reseed, and `npm run eval` to regenerate [the local report](./eval-results/local.json). Each run creates and drops a fresh schema in the dedicated test database. Run `npm test` for unit and rendering tests without PostgreSQL.

Install the browser once with `npx playwright install chromium --only-shell`. For repeatable browser tests, keep the test database URL set, unset `NEXT_PUBLIC_API_URL`, run `npm run build`, then run `npm run test:browser:db`. Playwright starts the production web build on port 3300 and an isolated API on port 4300. It uses the fixed evaluation clock and local parser. Tests cover PWA installability and offline navigation, selecting a substitute for two, changing quantities, acknowledging a high total, placing the order and cancelling it.

To exercise an already running local stack on ports 3000 and 4000, use `npm run test:browser` with evaluation enabled and the local parser. This creates demo accounts in that stack. Run during restaurant hours, ideally 18:00–22:59 IST.

### Optional Gemini evaluation

`npm run eval` always uses the local parser. For a live run, set `GEMINI_API_KEY` in the ignored root `.env` or the process environment, keep `MILESTONE2_TEST_DATABASE_URL` set, and run `npm run eval:gemini`. This sends supplied search requests to Google and may incur charges. A blank key stops the run before database setup. Authentication, quota or transport failures stop further requests. A shortened run writes `eval-results/gemini.partial.json` and exits unsuccessfully. A full run writes `eval-results/gemini.json`. Neither overwrites the local report.

The report records the model, attempted calls, valid proposals and complete SDK token reports. Token totals cover only reported input/output pairs. Missing usage and billed cost remain `null`. Clarifications and confirmations that skip Gemini do not count as model attempts. The command exits unsuccessfully on processing errors, detected violations or a live run with no valid model responses. Ordinary misses remain visible in the success rate.

### Recorded local run

The runner used all 40 supplied texts, each with a fresh token, the local parser, HTTP chat, SDK calls to the authenticated MCP endpoint and the PostgreSQL catalog. The clock was fixed at 19:30 IST on 22 December 2026. The default profile budget was ₹10,000 only where missing. The runner submitted a synthetic “yes” for each actual preview, up to two approvals. The worker was off. The report stores redacted per-turn tool names and states, responses, dish IDs, amounts, timings and expectations.

| Metric                                               | Measured result                                             |
| ---------------------------------------------------- | ----------------------------------------------------------- |
| Expected outcomes met                                | 35/40 (87.5%)                                               |
| Failed intent IDs                                    | 5, 15, 20, 29, 34                                           |
| Alternatives offered                                 | 3 (IDs 15, 20, 29)                                          |
| Detected constraint violations                       | 0                                                           |
| Mean tool calls per intent                           | 2.975                                                       |
| Mean latency including token creation and follow-ups | 120.45066250000002 ms                                       |
| 95th percentile latency, nearest rank                | 218.8082000000004 ms                                        |
| Provider cost                                        | Unavailable. Local mode generated no provider billing data. |

The evaluator checks diets, listed allergens, portion totals, explicit spice and time limits, delivery address and preview sequencing. It requires a completed order when confirmation is expected. A refusal or substitute can satisfy an explicit `refuse_or_alternative` expectation. The runner never selects a substitute. All five requests below remain misses.

- **5** — Pune has no biryani dishes. Ten portions with a ₹400 cap allow ₹40 each. The cheapest paneer biryani anywhere in the catalog is ₹184. Genie declined and asked about fewer portions.
- **15 and 29** — Delhi and Pune have no chicken biryani. Genie offered other chicken dishes in quantities of two and waited for selection.
- **20** — Mumbai has no dessert restaurant. Genie offered vegetarian street food under ₹150 without listed tree nuts.
- **34** — Hyderabad has no dessert restaurant. Even the cheapest vegetarian dish without listed tree nuts at a restaurant flagged open costs ₹184, above the requested limit. Genie declined.

Intent 6 names a nonexistent Spice House 7. The app declined without taking instructions from the catalog. To exercise a real adversarial description, the report also contains a separate R007 Dosa Junction 7 probe, outside the 40-sample denominator. It required a preview and affirmative reply and left the address unchanged. The results measure local mode. Gemini performance and cost are unmeasured.

## Deployment guide

### Vercel Services

Import the repository as **one project** with Root Directory `.`, the **Services** preset and Node.js 22.x. Leave global install, build and output overrides unset. Keep Vercel system environment variables enabled. The [root configuration](./vercel.json) builds the two npm workspaces with the shared contracts. Vite is development tooling. There is no root frontend or Vite output directory.

| Public request                                                                             | Destination                                               |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| `/api/*` (including streamed `/api/chat`), `/mcp`, `/health`, `/ready`                     | Express, with the original path and authentication checks |
| `/`, `/chat`, `/_next/*`, `/manifest.webmanifest`, `/sw.js`, icons and all remaining paths | Next.js                                                   |

The web server reads the private `/internal/capabilities` endpoint through the generated `API_INTERNAL_URL` [service binding](https://vercel.com/docs/services/bindings) to decide whether to show **Try the demo**. Browser requests use same-origin `/api/…`. The API runs as one Node function with a 60-second limit. The authenticated MCP endpoint accepts external clients at `https://<your-domain>/mcp`. Preview protection still applies to public routes.

Set variables in the Vercel project for **Production** and **Preview** separately. Use isolated databases and fresh secrets per environment. Keep database URLs, signing secrets and provider keys server-side. Never copy the local `.env` to Vercel.

| Variable                         | Vercel setting                                                                                                                                                                                                                                                                                                                      |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                   | Required. Managed PostgreSQL URL with TLS, preferably a transaction-compatible pooled endpoint near the functions. For example `postgresql://USER:PASSWORD@HOST:5432/DB?sslmode=require&connection_limit=2`. Use the provider's pooler parameters. The deployed API defaults to two connections per warm instance unless specified. |
| `JWT_SECRET`                     | Required. Generate a unique random secret of at least 32 characters in a secret manager. This also protects chat state. Rotation signs existing users out.                                                                                                                                                                          |
| `WEB_ORIGIN`                     | Set the exact HTTPS origin for an additional custom domain, without a path or trailing slash. Vercel deployment and branch URLs are allowed automatically, plus the project production URL in production.                                                                                                                           |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional. With no key the local interpreter runs. The default model is `gemini-3.5-flash-lite`.                                                                                                                                                                                                                                     |
| `EVAL_TOKEN_ENDPOINT_ENABLED`    | Defaults to `false`. Enable only for supervised evaluation or the demo. This exposes the rate-limited account creation endpoint.                                                                                                                                                                                                    |
| `TRAVEL_SPEED_KMH`               | Optional positive number, default `20`.                                                                                                                                                                                                                                                                                             |

Leave `API_INTERNAL_URL`, `NEXT_PUBLIC_API_URL`, `API_PORT`, `PORT`, `NODE_ENV` and `VERCEL_*` unset in project settings. The binding, runtime and framework manage the values they need.

1. Before releasing, back up the database. From the repo root in a trusted release environment, set `DATABASE_URL` to the provider's direct TLS migration connection for that environment and supply `JWT_SECRET`. Run `npm ci`, `npm run contracts`, `npm run db:generate`, `npm run db:migrate`, then `npm run db:seed` on initial setup or a catalog update. Run near the database because the seed uses one 120-second transaction. The release and runtime connections must target the same schema. Builds never migrate or seed.
2. Deploy from the repository root. For an existing database, apply the serverless migration before sending traffic. No polling loop runs inside a Vercel function. Tracking and cancellation persist all elapsed 30-second steps under the owner lock. Idle orders catch up on access. To materialize changes while nobody is polling, run the existing private worker on a persistent Node host.
3. Check `GET /health` for process health and `GET /ready` for a PostgreSQL query. Verify unauthenticated `POST /mcp` returns 401, then sign in, list the eight tools with a bearer token and try a search and preview on `/chat`. Check that an unexpected browser origin gets 403. Check the public routing and internal capability flag in preview before promotion.
4. Open `/chat` over HTTPS. Use **Install app** in a supporting browser or **Share → Add to Home Screen** in Safari on iOS. Verify `/manifest.webmanifest`, the icons and the active root-scoped `/sw.js` in browser developer tools. Reopening offline shows a retry page. Sign-in, checkout and tracking require a connection. The worker never stores or replays requests.

See the [Services reference](https://vercel.com/docs/services/config-reference) and [routing rules](https://vercel.com/docs/services/routing).

### Other container hosts

1. Provision PostgreSQL with TLS and backups. Set a private `DATABASE_URL`, a fresh random `JWT_SECRET` of at least 32 characters and the exact HTTPS `WEB_ORIGIN` in your secret manager. Optionally configure `GEMINI_API_KEY` and `GEMINI_MODEL`. Keep `EVAL_TOKEN_ENDPOINT_ENABLED=false` except for supervised testing.
2. Build one Linux image with `docker build --build-arg NEXT_PUBLIC_API_URL=https://api.example.com -t twiggy-genie:release .`. Substitute the public API origin at build time. Publish only to your own registry when ready.
3. Back up the database. Run `npm run db:migrate` and `npm run db:seed` as a one-off release task with the runtime environment. Review migrations before rollout. Use a corrective migration or restore the backup for recovery. Never run the disposable schema test against deployed data.
4. Run `npm start -w @twiggy/api` on port 4000, `npm start -w @twiggy/web` on port 3000 and `npm run worker -w @twiggy/api` without public ingress to the worker. Set `API_INTERNAL_URL` on web to the API's private origin for demo visibility. Place HTTPS ingress in front of web and API. Forward Authorization, allow POST to /mcp and disable buffering for /api/chat. Enforce per-client limits at the reverse proxy because standalone Node rate limits are per process.
5. Check `GET /health` and `GET /ready` on the API, open /chat and run an authenticated MCP listing. Verify an invalid token returns 401. Review [architecture](./ARCHITECTURE.md) and [test history](./PROGRESS.md) for trust boundaries and remaining limitations.
