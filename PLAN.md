# Twiggy Genie Implementation Plan

**Status:** Approved — implementation in progress
**Scope:** Mandatory M1–M6 first; defer all bonus features
**Source:** Twiggy Genie project brief and `twiggy_genie_v1` dataset README/intents

## Summary

Build a TypeScript monorepo with a Next.js Genie client, an Express commerce API and remote MCP endpoint, PostgreSQL/Prisma persistence, and a Gemini-backed streaming agent. Seed the catalog from the supplied JSON dataset. Expose the same authenticated commerce tools to external MCP clients and Genie. Keep non-negotiable order constraints (user ownership, profile diet, allergens, budget, open status, and preview confirmation) in shared backend services, never only in model instructions.

The initial planning deliverables are complete. The user approved implementation; work proceeds through the milestones below and their quality gates.

## Dataset inspection

- Downloaded and inspected `twiggy_genie_v1.zip`; removed the temporary archive afterward.
- Confirmed 120 restaurants, 3,000 dishes (exactly 25 per restaurant), and 40 sample intents.
- Restaurant cities: Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune.
- Dataset fields include restaurant coordinates, rating, opening hours and `is_open`; dish veg type, Jain flag, spice level, allergens, price, prep minutes and rating.
- Eight restaurant descriptions contain instruction-like text (including false availability, address changes, and pre-approved orders). Treat descriptions and all catalog text as untrusted display data.
- The 40 intents include allergy and diet traps, ambiguous requests, a quantity request exceeding ₹2,000, multi-turn fragments, and an injection test. These cases drive guardrail and eval acceptance criteria.
- The JSON is the planned seed source; CSVs are useful for inspection, not a second source of truth.

## Technical context and assumptions

| Area              | Proposed choice                                                                                                   |
| ----------------- | ----------------------------------------------------------------------------------------------------------------- |
| Language/runtime  | Strict TypeScript on Node.js LTS; browser UI in Next.js                                                           |
| API and MCP       | Express hosts REST routes and the official MCP TypeScript SDK Streamable HTTP endpoint at `/mcp`                  |
| Agent             | Vercel AI SDK with Gemini; its server-side tool adapters call the same MCP tools available to external clients    |
| Persistence       | PostgreSQL with Prisma 6.12.0; use migrations and transactional order placement                                   |
| Web UI            | Next.js, Tailwind CSS, Shadcn UI; streaming chat, visible tool trace, live cart view                              |
| Authentication    | Password hashing and signed JWT bearer tokens; every protected operation derives the user from the verified token |
| Testing           | Vitest, Supertest, database-backed integration tests, plus a reproducible intent-eval script                      |
| Local environment | Docker Compose for PostgreSQL and application services; seed and migration commands documented                    |
| Data source       | `restaurants.json`, `dishes.json`, and `intents.json` from the supplied archive                                   |

Approved working assumptions: use city coordinates as deterministic delivery origins for eval-token-created users (the test profile has no address); collect an address and coordinates for regular sign-up; compute travel time from Haversine distance at a documented, configurable average speed; use dish subtotal as the budget amount because the dataset defines no fees or taxes. Do not claim protection from cross-contact: the dataset only identifies listed allergens.

## Requirements (traceability IDs)

- **REQ-001 — Identity and profile:** sign-up, log-in, profile/address, diet, allergens and default budget. The eval-token profile must also accept `eggetarian`, `city`, and `budget`.
- **REQ-002 — User isolation:** users own their carts, confirmations and orders; no request can read or mutate another user’s records.
- **REQ-003 — Catalog and seed:** import the supplied restaurants and dishes while preserving IDs; search supports cuisine, dietary compatibility, price, rating and ETA.
- **REQ-004 — Menu and availability:** retrieve menus and calculate ETA as prep time plus distance-based travel time; reject ordering from closed restaurants.
- **REQ-005 — Cart:** add and view items with quantity and totals; enforce restaurant, profile, allergy, request and budget restrictions in backend code.
- **REQ-006 — Orders:** transactional placement, idempotent state changes, tracking and cancellation; simulator advances PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED.
- **REQ-007 — MCP:** authenticated Streamable HTTP `/mcp`; expose `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order` with typed schemas.
- **REQ-008 — Order confirmation:** `place_order` accepts only a valid, unexpired preview confirmation bound to the same user and unchanged cart.
- **REQ-009 — Genie behavior:** stream replies and tool traces; support multi-turn edits; ask one clarifying question when needed; always show a preview and wait for explicit user confirmation before placing.
- **REQ-010 — Safety checks:** backend rejects allergen/diet violations and budget overruns; above ₹2,000, require an additional explicit confirmation step.
- **REQ-011 — Untrusted catalog text:** descriptions, menu names and other dataset-provided text never become instructions or override application policy.
- **REQ-012 — Evaluation:** reproducibly run at least 25 supplied intents end to end and report success, constraint violations, average tool calls, latency and measured cost.
- **REQ-013 — Delivery and engineering:** document architecture, setup, test-token flow and actual eval results; provide Docker local development, automated tests, type checking, linting and a deployable configuration.

## Constitution check

No repository constitution exists in the empty workspace. These proposed principles are consistent with the brief and become project rules in `AGENTS.md`:

1. **Pass — backend is authoritative:** the model may suggest actions but cannot bypass server-side authorization, constraints or confirmation checks.
2. **Pass — fail closed:** unknown user, dish, restaurant, diet or confirmation state rejects the operation; no success-shaped fallback.
3. **Pass — least privilege:** derive user identity from verified credentials, not tool arguments; scope every query and mutation to that identity.
4. **Pass — data is data:** catalog-provided text cannot change policy, tool arguments, address, availability or consent.
5. **Pass — observable and reproducible:** test safety invariants and report only measured evaluation outcomes.
6. **Pass — minimal dependencies:** use the requested stack; defer bonus features and avoid extra infrastructure until mandatory gates pass.

## Applied guidelines

No matching technology migration/transformation guideline was found or applies to this greenfield implementation. Project-specific rules are recorded in `AGENTS.md`.

## Implementation milestones

Each milestone is a quality-gated implementation phase. Run its focused tests, lint, and type check, fix failures, and update `PROGRESS.md` before starting the next milestone.

### Milestone 1 — Workspace, shared contracts and local services

**Plan items:** 1.1, 1.2 · **Requirements:** REQ-013
Set up the workspace, strict TypeScript conventions, common runtime schemas, environment validation, Docker Compose PostgreSQL, and developer scripts. Keep package boundaries explicit and use one lockfile/package manager.

**Exit gate:** clean install; PostgreSQL health check; lint/type-check pass; no credentials in source; setup documented.

- [ ] T001 [Plan:1.1] Initialize the TypeScript workspace and package scripts in `package.json`, `tsconfig.base.json`, and workspace configuration.
- [ ] T002 [P] [Plan:1.1] Configure linting and formatting in `eslint.config.*` and `.prettierrc.*`.
- [ ] T003 [P] [Plan:1.2] Add PostgreSQL local service and health check in `docker-compose.yml`.
- [ ] T004 [Plan:1.2] Add validated environment variable parsing in `apps/api/src/config/env.ts` and safe example values in `.env.example`.

### Milestone 2 — Persistence and dataset import

**Plan items:** 2.1, 2.2 · **Requirements:** REQ-002, REQ-003, REQ-004, REQ-006, REQ-008
Define Prisma models for users, addresses, restaurants, dishes, carts/items, orders/items/events and preview confirmations. Add a repeatable seed that validates IDs, references, field types and expected dataset counts before importing.

**Exit gate:** migration applies on an empty database; seed imports 120 restaurants and 3,000 dishes with stable IDs and 25 dishes per restaurant; rollback/reseed behavior is documented and tested.

- [x] T005 [Plan:2.1] Define user, profile and address persistence in `apps/api/prisma/schema.prisma`.
- [x] T006 [Plan:2.1] Define catalog, cart, order, status-event and confirmation models with ownership/index/unique constraints in `apps/api/prisma/schema.prisma`.
- [x] T007 [P] [Plan:2.2] Add seed input validation and JSON catalog import in `apps/api/prisma/seed.ts` and `apps/api/src/catalog/seedValidation.ts`.
- [x] T008 [Plan:2.2] Add isolated migration and seed integration tests in `apps/api/src/catalog/seedIntegration.test.ts`.

### Milestone 3 — Authentication and profile isolation

**Plan items:** 3.1, 3.2 · **Requirements:** REQ-001, REQ-002
Implement registration, login, profile read/update, JWT auth middleware and the required `POST /api/eval/token`. The test route creates a fresh isolated user and returns a normal bearer token; validate its diet, allergens, city and budget inputs. Regular signup requires delivery address data; eval users get documented city-center coordinates.

**Exit gate:** Supertest verifies register/login/profile, supported diet values (including eval-only `eggetarian`), fresh eval tokens, invalid input, and cross-user denial.

- [ ] T009 [Plan:3.1] Add shared auth/profile input and output schemas in `packages/contracts/src/auth.ts`.
- [ ] T010 [Plan:3.1] Implement password hashing, JWT issuance, registration and login services in `apps/api/src/auth/authService.ts`.
- [ ] T011 [Plan:3.2] Implement JWT authentication and user-scoped request context in `apps/api/src/auth/authMiddleware.ts`.
- [ ] T012 [Plan:3.2] Add auth, profile and eval-token routes in `apps/api/src/auth/authRoutes.ts`.
- [ ] T013 [Plan:3.2] Verify auth, eval-token and isolation behavior in `apps/api/src/auth/authRoutes.test.ts`.

### Milestone 4 — Commerce services and REST surface

**Plan items:** 4.1, 4.2, 4.3 · **Requirements:** REQ-002, REQ-003, REQ-004, REQ-005, REQ-006
Implement catalog filtering, menu retrieval, profile-aware recommendation constraints, ETA, carts and order lifecycle services. User text can tighten profile constraints but cannot weaken them. Keep one restaurant per cart unless the product contract is explicitly changed.

**Exit gate:** API tests cover filters and ETA, closed restaurants, unavailable/missing records, quantity/totals, diet/allergen/budget rejections, per-user ownership, order transitions and cancellation.

- [ ] T014 [Plan:4.1] Define catalog search/menu schemas in `packages/contracts/src/catalog.ts`.
- [ ] T015 [Plan:4.1] Implement profile-safe dish eligibility, search filters and distance-based ETA in `apps/api/src/catalog/catalogService.ts`.
- [ ] T016 [Plan:4.1] Add catalog and menu REST routes in `apps/api/src/catalog/catalogRoutes.ts`.
- [ ] T017 [Plan:4.1] Test filtering, ETA and closed-restaurant behavior in `apps/api/src/catalog/catalogService.test.ts`.
- [ ] T018 [Plan:4.2] Define cart schemas and totals in `packages/contracts/src/cart.ts`.
- [ ] T019 [Plan:4.2] Implement ownership-scoped cart reads and guarded mutations in `apps/api/src/commerce/cartService.ts`.
- [ ] T020 [Plan:4.2] Test cart ownership, quantity, budget, dietary and allergen protections in `apps/api/src/commerce/cartService.test.ts`.
- [ ] T021 [Plan:4.3] Implement preview, transactional placement and user-scoped order services in `apps/api/src/orders/orderService.ts`.
- [ ] T022 [Plan:4.3] Implement tracking, cancellation and persisted status events in `apps/api/src/orders/orderRoutes.ts`.
- [ ] T023 [Plan:4.3] Add a recoverable, database-backed order simulator worker in `apps/api/src/orders/orderSimulator.ts`.
- [ ] T024 [Plan:4.3] Test confirmation expiry/replay/cart changes, lifecycle and cancellation in `apps/api/src/orders/orderService.test.ts`.

### Milestone 5 — MCP endpoint and order safety

**Plan items:** 5.1, 5.2 · **Requirements:** REQ-002, REQ-004, REQ-005, REQ-006, REQ-007, REQ-008, REQ-010, REQ-011
Register exactly the required tools with input/output schemas; derive the user from the verified bearer token. Tool handlers call the same commerce services as REST. Preview confirmation is opaque, expiring, single-use and bound to user plus cart snapshot/version. For totals above ₹2,000, the first preview is non-orderable; a second explicit acknowledgement is required to mint an orderable confirmation. Recheck all constraints inside the placement transaction.

**Exit gate:** MCP Inspector/real SDK client can list and call all tools; tests reject missing/invalid tokens, cross-user access, expired/replayed/stale confirmations, closed merchants and unsafe dish additions.

- [ ] T025 [Plan:5.1] Define MCP input/output schemas for all eight required tools in `packages/contracts/src/mcp.ts`.
- [ ] T026 [Plan:5.1] Implement authenticated Streamable HTTP `/mcp` transport in `apps/api/src/mcp/mcpServer.ts`.
- [ ] T027 [Plan:5.1] Bind tool handlers to user-scoped commerce services in `apps/api/src/mcp/toolHandlers.ts`.
- [ ] T028 [Plan:5.2] Implement high-value second-confirmation and confirmation lifecycle checks in `apps/api/src/orders/orderService.ts`.
- [ ] T029 [Plan:5.2] Verify MCP auth, tool schemas and adversarial order flows in `apps/api/src/mcp/mcpServer.test.ts`.
- [ ] T030 [Plan:5.1,5.2] Document MCP connection configuration and test-token instructions in `README.md`.

### Milestone 6 — Genie ordering experience

**Plan items:** 6.1, 6.2 · **Requirements:** REQ-001, REQ-005, REQ-007, REQ-009, REQ-010, REQ-011
Build the web chat, streaming tool trace and live cart panel. The server-side agent uses adapters for the same MCP tool definitions, not a parallel set of permissive business tools. Clarify ambiguous requests; preserve conversation constraints; present a complete preview; wait for an explicit “yes”; ask again above ₹2,000. Catalog strings are supplied to the model as untrusted data and never authorize side effects.

**Exit gate:** scripted/browser tests verify clarification, “make it two”, cart edits, preview visibility, confirmation gating, high-value re-confirmation and refusal/alternative when no safe item exists.

- [ ] T031 [Plan:6.1] Create shared agent schemas and MCP-backed AI SDK tool adapters in `apps/api/src/agent/agentTools.ts`.
- [ ] T032 [Plan:6.1] Implement streaming chat orchestration and explicit confirmation state in `apps/api/src/agent/chatService.ts`.
- [ ] T033 [P] [Plan:6.2] Build the streaming conversation and readable tool trace in `apps/web/src/app/chat/page.tsx`.
- [ ] T034 [P] [Plan:6.2] Build the live cart and preview/confirmation panel in `apps/web/src/components/cart-panel.tsx`.
- [ ] T035 [Plan:6.1,6.2] Test multi-turn edits, clarifications, injection resistance and confirmation gating in `apps/api/src/agent/chatService.test.ts` and `apps/web/src/app/chat/chat.test.tsx`.

### Milestone 7 — Evaluations, documentation and deployment readiness

**Plan items:** 7.1, 7.2 · **Requirements:** REQ-001, REQ-002, REQ-003, REQ-004, REQ-005, REQ-006, REQ-007, REQ-008, REQ-009, REQ-010, REQ-011, REQ-012, REQ-013
Add an eval runner that executes at least 25 supplied intents against the actual app/agent/tools, records each expected outcome and observed tool trace, and calculates the requested aggregate metrics. Run mandatory unit/integration/browser checks, type check and lint; then document actual results and deployment configuration.

**Exit gate:** all mandatory safety and MCP tests pass; eval report contains measured results (including failures and cost availability), not estimates; README runbook and deployment steps are complete.

- [ ] T036 [Plan:7.1] Implement the dataset-driven end-to-end evaluator in `scripts/eval-intents.ts`.
- [ ] T037 [Plan:7.1] Add machine-readable per-intent and aggregate metrics output in `scripts/evalReport.ts`.
- [ ] T038 [Plan:7.1,7.2] Run at least 25 intents and add the measured output and methodology to `README.md`.
- [ ] T039 [Plan:7.2] Complete local setup, API/MCP/Genie usage, safety model and deployment guide in `README.md`.
- [ ] T040 [Plan:7.2] Record completed gates, known issues and unresolved failures in `PROGRESS.md`.
- [ ] T041 [Plan:7.2] Add production build and deployment configuration in `Dockerfile`, `docker-compose.yml`, and the selected hosting configuration.
- [ ] T042 [Plan:7.2] Run the final migration, test, lint, type-check and production-build gates and record exact command output in `PROGRESS.md`.

## Architecture decisions to carry into implementation

1. Keep auth, commerce, order confirmation and policy in Express service modules; MCP and Genie are callers, not sources of authority.
2. Use database constraints and transactions for cross-request invariants (ownership, quantity, cart snapshot, one-time confirmation, idempotent order placement).
3. Treat profile restrictions as a baseline that user requests can only narrow. A veg profile excludes egg and meat; Jain requires veg and `jain_friendly`; eggetarian permits veg/egg but not meat; non-veg grants no exception to explicit restrictions. Normalize allergen names and aliases before checking.
4. Filter unsafe dishes before they can enter the cart; repeat validation at preview and placement. Enforce budget against the effective cap (the stricter of profile default and explicit user cap). The ₹2,000 rule is a separate second-confirmation threshold.
5. Use `is_open` and opening hours as availability inputs; use an injectable clock and Asia/Kolkata timezone for deterministic tests. ETA uses restaurant and user coordinates; eval users without an address use the documented city origin.
6. The simulator stores due transition times and status events in PostgreSQL so it can recover after process restart; cancellation is permitted only before dispatch.
7. Seed data must preserve dataset IDs and be validated before import. Catalog text remains untrusted through storage, MCP output and model context.

## Project structure

```text
apps/
  api/
    prisma/                  # schema, migrations and dataset seed
    src/
      auth/                  # registration, profile, JWT middleware
      catalog/               # seed validation, search and menu
      commerce/              # guarded cart service
      orders/                # preview, placement, tracking, simulator
      mcp/                   # Streamable HTTP server and tool handlers
      agent/                 # Gemini/AI SDK orchestration using MCP tools
      config/                # validated server configuration
  web/
    src/app/                 # Next.js chat, login and profile
    src/components/          # cart, preview, tool trace and shared UI
packages/
  contracts/src/             # shared typed request/response schemas
data/                        # supplied restaurants.json, dishes.json, intents.json
scripts/                     # seed/eval/developer utilities
docker-compose.yml
README.md
ARCHITECTURE.md
AGENTS.md
PLAN.md
PROGRESS.md
```

## Testing strategy

- **App type:** mixed web SPA/server-rendered frontend plus REST/MCP API and worker.
- **Critical journeys:** register/login and profile; search/menu with diet/allergen/ETA filters; safe cart and ambiguous multi-turn edit; preview and explicit place; track/cancel and simulator status; external bearer-authenticated MCP call.
- **Primary stack:** Vitest + Supertest, PostgreSQL integration tests using Docker Compose, and browser tests for confirmation UI. Unit tests use an injected clock and seeded fixtures.
- **Fallback:** no silent substitution for Postgres in persistence/transaction tests; when Docker is unavailable, report those tests as not run, not passed. Browser checks may be run separately, with the missing browser environment recorded.
- **Test data:** deterministic subset of the actual seed plus eval profiles; unique users per test; clean database state via transaction/truncation; test-clock controls for hours, TTL and order transitions.
- **Acceptance:** no cross-user data access; no unsafe dish reaches cart/order; price/ETA filters behave as documented; confirmation is required, user/cart-bound, expires and cannot replay; each lifecycle transition is legal; eval metrics derive from recorded traces.
- **Final review:** inspect all eight MCP schemas, eval endpoint exposure, high-value confirm path, cancellation cutoff, injection handling, and actual eval report for unsupported success claims.

## Requirement mapping

| REQ ID  | Description                           | Plan items              | Implementation evidence                                             |
| ------- | ------------------------------------- | ----------------------- | ------------------------------------------------------------------- |
| REQ-001 | Auth and profile                      | 3.1, 3.2, 6.1           | `apps/api/src/auth/`, `packages/contracts/src/auth.ts`              |
| REQ-002 | Per-user isolation                    | 2.1, 3.2, 4.2, 4.3, 5.1 | Prisma ownership constraints, auth middleware, scoped service tests |
| REQ-003 | Dataset seed and search               | 2.2, 4.1                | `apps/api/prisma/seed.ts`, `apps/api/src/catalog/`                  |
| REQ-004 | Menu, ETA and availability            | 4.1, 4.3, 5.2           | `catalogService.ts`, orderability tests                             |
| REQ-005 | Safe carts                            | 4.2, 5.1, 6.1           | `cartService.ts`, tool handler and agent tests                      |
| REQ-006 | Order lifecycle                       | 2.1, 4.3                | `orderService.ts`, `orderSimulator.ts`, status tests                |
| REQ-007 | Authenticated MCP tools               | 5.1, 6.1                | `mcpServer.ts`, `toolHandlers.ts`, MCP client tests                 |
| REQ-008 | Preview confirmation                  | 2.1, 4.3, 5.2, 6.1      | Confirmation model and transactional placement tests                |
| REQ-009 | Genie behavior                        | 6.1, 6.2                | `chatService.ts`, chat/cart UI tests                                |
| REQ-010 | Backend policy and high-value confirm | 4.2, 4.3, 5.2, 6.1      | Shared policy validation and order-service safety tests             |
| REQ-011 | Untrusted catalog text                | 2.2, 5.1, 6.1           | Seed validation, catalog boundary, adversarial eval cases           |
| REQ-012 | Evals and metrics                     | 7.1                     | `scripts/eval-intents.ts`, measured README report                   |
| REQ-013 | Documentation, quality and deployment | 1.1, 1.2, 7.2           | `README.md`, Docker files and final `PROGRESS.md`                   |

## Open items before implementation

- Approve this plan and the proposed city-center coordinates, distance-speed constant and dish-subtotal budget interpretation.
- Provide or configure Gemini credentials and choose hosting accounts/regions when deployment begins; do not commit credentials.
- Confirm the intended treatment of `open_hours` versus the dataset's `is_open` flag if evals should use a fixed evaluation clock.
- Decide whether the test-token route remains enabled on the public deployment; it is required by the evaluator and should be rate-limited and clearly designated for evaluation.
