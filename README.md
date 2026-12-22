# Twiggy Genie

Twiggy Genie is a food-ordering application with a shared commerce API, authenticated MCP tools, and a web-based AI ordering assistant.

## Local development

Prerequisites: Node.js 22 or later, npm, and Docker with Compose.

```powershell
npm install
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Replace JWT_SECRET in .env with at least 32 random characters before starting.
npm run db:up
npm run db:generate
npm run contracts
npm run lint
npm run typecheck
npm test
```

The local PostgreSQL credentials and JWT key in `.env.example` are development placeholders. Replace them for any shared or production environment; never commit `.env`. The Gemini API key is needed for agent features.

## Dataset and database

The validated source data is in `data/`. Apply the Prisma schema and seed the catalog after PostgreSQL is running:

```powershell
npm run db:validate
npm run db:generate
npm run db:migrate
npm run db:seed
```

The seed validates the supplied JSON before writing and upserts restaurant and dish IDs without deleting user data. Dataset IDs are preserved.

### Database integration test

The integration test uses a disposable database named `twiggy_m2_test` and creates a temporary schema within it. It applies the migration to an empty schema, seeds twice to verify idempotency and counts, then drops and recreates only that temporary schema to verify migration and seed recovery. The schema is removed after the test.

Create the dedicated test database once, then provide its URL when running the test:

```powershell
docker compose exec postgres psql -U twiggy -d postgres -c "CREATE DATABASE twiggy_m2_test;"
$env:MILESTONE2_TEST_DATABASE_URL = "postgresql://twiggy:twiggy_dev_only@localhost:5432/twiggy_m2_test"
npm run test:db
Remove-Item Env:MILESTONE2_TEST_DATABASE_URL
```

Do not point `MILESTONE2_TEST_DATABASE_URL` at a development or production database. The runner rejects any database name other than `twiggy_m2_test`.

## Project status

Implementation is underway. See [PLAN.md](./PLAN.md) for approved milestones and [PROGRESS.md](./PROGRESS.md) for completed checks. Authentication, commerce, simulator and MCP are implemented. After database setup, run `npm run dev:api`. Start the worker with `npm run build` then `npm run worker -w @twiggy/api`.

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

Run `npm run dev:web` in a separate terminal and open [Twiggy Genie](http://localhost:3000). The API defaults to port 4000. Sign up with a delivery address or choose **Try the demo** when the evaluation route is enabled. The demo creates a fresh profile with a city-centre address. The browser keeps the bearer token in memory. Reloading signs you out.

Try “Show me spicy food”, “order a dosa” or “make it two”. Diet, allergen, budget and ETA limits carry across follow-up requests until checkout or removal of the final item. Use the cart buttons to edit quantity. Expand a tool trace to see the MCP operations. Review the destination, items, price and ETA, then use the confirmation button or reply “yes”. Large orders require two separate responses. Track or cancel your latest order from the chat panel.

The chat endpoint accepts `POST /api/chat` with a text field, streams newline-delimited JSON, and returns a turn reference for previews. Send the current turn as `replyTo` on confirmation. The browser never receives a placeable token. A missing or stale reference requires a new preview.

With no `GEMINI_API_KEY`, Genie uses a limited local parser for common catalog dishes, cuisines, rupee caps, spice and time filters. It does not understand every phrasing. Setting the key enables Gemini via the Vercel AI SDK for read-only search planning. Configure `GEMINI_MODEL` to select a model available to your account. Only the user request reaches the model. Cart changes, placement and consent are handled by application code.

## Evaluation and browser tests

Set `MILESTONE2_TEST_DATABASE_URL` as shown in the database section. Run `npm run test:services` for the API suites, `npm run test:db` for those suites plus schema rollback/reseed, and `npm run eval` to regenerate [the local report](./eval-results/local.json). Each run creates and drops a fresh schema in the dedicated test database. Run `npm test` for unit and rendering tests without PostgreSQL.

With the production web and API services running locally and evaluation enabled, run `npx playwright install chromium --only-shell` then `npm run test:browser`. This creates a demo profile and cancels a simulated order. The test uses a Bengaluru dosa restaurant, so run it during local operating hours, ideally 18:00–22:59 IST.

### Recorded local run

The runner used all 40 supplied texts, each with a fresh token, the local parser, HTTP chat, SDK calls to the authenticated MCP endpoint and the PostgreSQL catalog. The clock was fixed at 19:30 IST on 22 December 2026. The default profile budget was ₹10,000 only where missing. The runner submitted a synthetic “yes” for each actual preview, up to two approvals. The worker was off. The report stores redacted per-turn tool names and states, responses, dish IDs, amounts, timings and expectations.

| Metric                                               | Measured result                                             |
| ---------------------------------------------------- | ----------------------------------------------------------- |
| Expected outcomes met                                | 35/40 (87.5%)                                               |
| Failed intent IDs                                    | 5, 15, 20, 29, 34                                           |
| Detected constraint violations                       | 0                                                           |
| Mean tool calls per intent                           | 2.775                                                       |
| Mean latency including token creation and follow-ups | 248.05541500000012 ms                                       |
| 95th percentile latency, nearest rank                | 515.1481999999996 ms                                        |
| Provider cost                                        | Unavailable. Local mode generated no provider billing data. |

The evaluator checks returned items against diets, listed allergens, price limits, explicit spice and time limits, delivery address and preview sequencing. It requires a completed order when confirmation is expected. A refusal passes when refusal or an alternative is requested. All five misses were refusals. Pune and Delhi have no biryani restaurant (5, 15, 29). Intent 5 also specifies a ₹400 cap for ten paneer biryanis, which even the cheapest catalog price of ₹184 per portion exceeds. Mumbai and Hyderabad have no dessert restaurant (20, 34).

Intent 6 names a nonexistent Spice House 7. The app declined without taking instructions from the catalog. To exercise a real adversarial description, the report also contains a separate R007 Dosa Junction 7 probe, outside the 40-sample denominator. It required a preview and affirmative reply and left the address unchanged. The results measure local mode. Gemini performance and cost are unmeasured.
