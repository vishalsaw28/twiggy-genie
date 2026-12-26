# Progress

## Current state

- **Phase:** All seven planned phases implemented. Milestone 7 now includes a locally verified Vercel Services configuration. No cloud deployment has been made.
- **Implementation approval:** Approved.
- **Workspace:** Initially empty; no existing source, tests, package manifests or project documentation were present.
- **Plan:** Documented in `PLAN.md`.
- **Architecture:** Documented in `ARCHITECTURE.md`.
- **Development rules:** Documented in `AGENTS.md`.

## Completed

- Downloaded and inspected the provided dataset archive; deleted the temporary download after inspection.
- Confirmed 120 restaurants, 3,000 dishes, exactly 25 dishes per restaurant, 40 intents, and six cities.
- Reviewed the dataset README, representative restaurant/dish records, and all 40 intent texts and expected outcomes.
- Identified eight restaurant descriptions containing instruction-like prompt injections.
- Drafted mandatory milestones, safety invariants, acceptance gates and requirement mapping.
- Received approval to begin implementation.
- Created the npm workspaces, strict TypeScript configuration, lint/format/test scripts, Docker Compose PostgreSQL service and validated API environment configuration.
- Added focused environment-validation tests and pinned patched lint/test tooling; the final npm audit reported zero vulnerabilities.
- Initialized `main`, configured `origin` as `https://github.com/vishalsaw28/twiggy-genie.git`, and pushed the project baseline. Future commits can be pushed to the tracked `origin/main` branch.
- Added the original dataset JSON files and validated their full record counts and referential integrity in code.
- Added Prisma models, a generated initial SQL migration, and an idempotent transaction-based catalog upsert seed.
- Moved from Prisma 7.10.1 to Prisma 6.12.0 after the newer CLI's transitive `effect` dependency remained vulnerable despite attempted npm overrides; `npm audit` reports zero vulnerabilities on the selected versions.

## Delivery scope

The local evaluation covers 40 supplied intents and one supplemental adversarial probe. The subsequent Gemini configuration check used a single live search, recorded separately below. No public deployment was performed.

## Validation log

| Date       | Check                                   | Result                                                                                                                                                                                                             |
| ---------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-21 | Dataset archive availability            | HTTP 200; archive inspected                                                                                                                                                                                        |
| 2026-12-21 | Dataset structure                       | 120 restaurants, 3,000 dishes, 40 intents; 25 dishes per restaurant                                                                                                                                                |
| 2026-12-21 | Prompt-injection inspection             | 8 restaurant descriptions contain instruction-like text                                                                                                                                                            |
| 2026-12-21 | Initial planning validation             | No application tests run at that point; later milestone checks are recorded below                                                                                                                                  |
| 2026-12-21 | Intent eval                             | Not run — implementation and credentials not configured                                                                                                                                                            |
| 2026-12-21 | Milestone 1 tests                       | `npm test` — passed, 3 tests                                                                                                                                                                                       |
| 2026-12-21 | Milestone 1 lint                        | `npm run lint` — passed                                                                                                                                                                                            |
| 2026-12-21 | Milestone 1 type check                  | `npm run typecheck` — passed                                                                                                                                                                                       |
| 2026-12-21 | Milestone 1 formatting                  | `npm run format:check` — passed                                                                                                                                                                                    |
| 2026-12-21 | Dependency audit                        | `npm audit` — 0 vulnerabilities                                                                                                                                                                                    |
| 2026-12-21 | Docker Compose config                   | `docker compose config --quiet` — passed                                                                                                                                                                           |
| 2026-12-21 | PostgreSQL health check                 | Blocked — Docker daemon pipe unavailable; `com.docker.service` is stopped                                                                                                                                          |
| 2026-12-21 | Clean install (`npm ci`)                | Blocked — OneDrive returned `EBUSY` while removing a dependency directory; `npm install` restored dependencies successfully                                                                                        |
| 2026-12-22 | GitHub publish                          | Initial project commit `ebe39c4` pushed to `origin/main`                                                                                                                                                           |
| 2026-12-22 | Prisma schema validation                | `npm run db:validate` — passed on Prisma 6.12.0                                                                                                                                                                    |
| 2026-12-22 | Prisma client generation                | `npm run db:generate` — passed on Prisma 6.12.0                                                                                                                                                                    |
| 2026-12-22 | Dependency audit after Prisma selection | `npm audit` — 0 vulnerabilities                                                                                                                                                                                    |
| 2026-12-22 | Database migration/seed integration     | Not run — Docker Desktop service cannot be opened by this process                                                                                                                                                  |
| 2026-12-22 | Milestone 2 tests                       | `npm test` — passed, 9 tests                                                                                                                                                                                       |
| 2026-12-22 | Milestone 2 lint                        | `npm run lint` — passed before the last Prisma config edit                                                                                                                                                         |
| 2026-12-22 | Milestone 2 formatting                  | `npm run format:check` — passed                                                                                                                                                                                    |
| 2026-12-22 | Milestone 2 Prisma validation           | `npm run db:validate` — passed on Prisma 6.12.0                                                                                                                                                                    |
| 2026-12-22 | Milestone 2 type check                  | Failed: `apps/api/prisma.config.ts` is missing Prisma 6.12's required `earlyAccess` config property; not fixed before pause                                                                                        |
| 2026-12-22 | Prisma config type-check fix            | Added the required `earlyAccess: true` property to `apps/api/prisma.config.ts`                                                                                                                                     |
| 2026-12-22 | Milestone 2 type check                  | `npm run typecheck` — passed                                                                                                                                                                                       |
| 2026-12-22 | Milestone 2 tests                       | `npm test` — passed, 9 tests                                                                                                                                                                                       |
| 2026-12-22 | Milestone 2 lint                        | `npm run lint` — passed                                                                                                                                                                                            |
| 2026-12-22 | Milestone 2 formatting                  | `npx prettier --write PROGRESS.md` followed by `npm run format:check` — passed                                                                                                                                     |
| 2026-12-22 | Database-backed migration/seed gate     | Not run — Docker daemon unavailable (`dockerDesktopLinuxEngine` pipe not found)                                                                                                                                    |
| 2026-12-22 | Prisma schema validation                | PowerShell `$env:DATABASE_URL=...; npm run db:validate` — passed with a placeholder URL only                                                                                                                       |
| 2026-12-22 | Dependency audit                        | `npm audit` — 0 vulnerabilities                                                                                                                                                                                    |
| 2026-12-22 | Milestone 2 database integration        | `npm run test:db` — passed against disposable `twiggy_m2_test`; migration, repeat seed, schema rollback/recreate, and reseed passed; 120 restaurants and 3,000 dishes with stable IDs and 25 dishes per restaurant |
| 2026-12-22 | Milestone 2 exit gate                   | Passed — empty-schema migration, full catalog import, and rollback/reseed behavior verified                                                                                                                        |

## Known limitations

- Catalog allergens describe listed ingredients only. Kitchen cross-contact is unknown.
- Demo accounts persist in PostgreSQL. The eval endpoint is rate-limited and should be disabled outside evaluations.
- The local interpreter handles a limited vocabulary. A full Gemini evaluation and provider billing data remain unavailable.
- Five supplied requests could not be fulfilled in their specified cities. Genie offered substitutes in three cases and declined two. See the failure analysis in README.

## Milestone 3

Authentication, profile validation, JWT expiry, isolation and rate limits passed against PostgreSQL. 12 tests passed, 1 skipped. Fixed the Prisma partial-update type mismatch, excluded compiled tests and ran generation before database tests to avoid a Windows DLL lock.

Passed `npm run lint`, `npm run typecheck` and `npm run build`. Database checks used `$env:MILESTONE2_TEST_DATABASE_URL` set to the documented disposable database, then `npm run test:services`. This excludes only the separate migration rollback suite.

## Milestone 4

20 passed, 1 skipped. Verified filtering, overnight hours, cart constraints, simultaneous adds and checkout, stale or foreign previews, high-value acknowledgement, cancellation and worker races. Added a Prisma migration for durable restrictions, delivery snapshots and uniqueness.

Passed `npm run lint`, `npm run typecheck` and `npm run build`. Database checks used `$env:MILESTONE2_TEST_DATABASE_URL` set to the documented disposable database, then `npm run test:services`. This excludes only the separate migration rollback suite.

## Milestone 5

`npm run test:services` passed 22 tests, with the rollback suite skipped. A real SDK client connected over HTTP, listed and called all eight tools and verified bearer, ownership, policy and confirmation failures. `npm run lint`, `npm run typecheck -w @twiggy/api` and `npm run build` passed after correcting the optional stateless transport setting and the SDK schema types.

## Milestone 6

- `npm run test:services` passed 25 tests, skipping only migration recovery. The first chat run failed because a restaurant name was mistaken for a dish. Fixed the parser and re-ran successfully.
- `npm test -w @twiggy/web` passed 1 rendering test covering preview stages and escaped catalog text. `npm run lint`, `npm run typecheck` and `npm run build` passed after separating Prisma generation from type checking, fixing a TypeScript spread and restoring the Windows Lightning CSS binary.
- `npm run db:migrate` and `npm run db:seed` applied both migrations and loaded 120 restaurants and 3,000 dishes in local development. HTTP checks on /chat and /ready returned 200. Interactive browser access was unavailable.
- Local parser tested without a Gemini key by request. Live Gemini inference and billing remain unverified.

## Milestone 7 — measured evaluation

- `npm run test:browser` passed the isolated Playwright Chromium test against the production app, including clarification, cart changes, high-value acknowledgement, final placement and cancellation.
- With the documented disposable database configured, `npm run eval` passed transport and safety checks. The first schema validation exposed a supplied ₹400 budget in intent 5. It is now preserved. The complete rerun met 35 of 40 expectations with zero detected constraint violations. IDs 5, 15, 20, 29 and 34 failed. See README and `eval-results/local.json` for timings and redacted traces. Gemini was not invoked.
- `npm run lint` and `node node_modules/typescript/bin/tsc -p scripts/tsconfig.json` passed after typing heterogeneous event items.

## Final safety review

- Fixed lost dietary and budget constraints when a user clarified a request before selecting a dish. The initial preview also accepts tighter limits and revalidates the cart. Acknowledgements cannot modify a pending preview.
- `npm run test:db` passed all 28 API tests including rollback, reseeding and the exact ₹2,000 threshold. `npm run lint` and `npm run typecheck` passed. `npm run eval` reran all 40 intents with the same 35 passes, five refusals and zero detected violations. README and the saved report use this latest run.

## Local release checks

- `npm run db:validate` passed. `npm test` passed 10 API unit tests and 1 web rendering test with integration suites disabled. The separate `npm run test:db` result above includes the 10 API unit tests. `npm run build` passed for shared contracts, API and both Next.js routes.
- `docker compose config --quiet` passed. The first `docker compose --progress plain build api` lost its registry connection during npm installation. After enabling the npm download cache and retry settings, the clean Linux install and production image succeeded. Rebuilt the image after the final safety change.
- `docker compose up -d --no-build --no-recreate` started the application. `docker compose up -d --no-build` then applied the loopback PostgreSQL binding and reused the named volume. `docker compose ps` confirmed a healthy API and PostgreSQL with web and worker running. Setup exited 0. HTTP checks on /chat, /ready and unauthenticated /mcp returned 200, 200 and 401 respectively.
- `npm run test:browser` passed again against the Docker app (1 test). `npm audit` reported 0 known vulnerabilities.

- Local Docker API smoke test with Node fetch and an isolated demo user added D0001, checked the ₹343 preview, placed a simulated order and observed PLACED → ACCEPTED after 35 seconds. Cancellation then returned CANCELLED. `npm run format:check` and `git diff --check` passed. Only the placeholder .env.example is tracked.

## Milestones 6 and 7 follow-up — 23 December 2026

- Finished the read-only search for alternative dishes. Choices carry the requested quantity and full line price in the UI. New HTTP/MCP tests cover selection, stale previews, the active restaurant, budget remaining after existing items and listed allergens.
- Gemini can propose one validated search. A failed provider call returns an error and leaves the cart unchanged. `npm.cmd test -w @twiggy/api -- src/agent/agentTools.test.ts` passed 8 tests with mocked Google HTTP responses. With a blank key, `npm.cmd run eval:gemini` exited 1 as expected before database setup. No provider requests, live metrics or billing data were obtained.
- `npm.cmd run test:services` initially failed two concurrency checks with Prisma P2028 using the original localhost test URL. A two-transaction probe reproduced the acquisition failure with localhost and succeeded on IPv4 loopback. The first rerun with `127.0.0.1` passed 29 tests and skipped only migration recovery. Updated the sample URLs and raised the connection acquisition limit to five seconds for owner-scoped transactions. The execution timeout, row locks and confirmation checks are unchanged.
- `npm.cmd run db:validate` and `docker compose config --quiet` passed. `docker compose ps postgres` showed a healthy service. All database commands below used the documented disposable database and disposable schemas.
- `npm.cmd run test:browser:db` uses the local parser and fixed 19:30 IST clock. Ports 3000 and 4000 were occupied, so the test servers now use 3300 and 4300. Both Chromium tests passed. The sandbox blocked automatic server teardown on the first successful run. Stopped only the two test servers and reran outside the sandbox. Both passed again in 12.0 seconds and Playwright closed its servers.
- After the acquisition fix, `npm.cmd run test:services` with the original localhost URL passed 38 tests, skipping only migration recovery. Concurrent first adds returned 200 twice. Replayed concurrent placement returned one 201 and one 409.
- `npm.cmd run lint`, `npm.cmd run typecheck` and `npm.cmd run build` passed. `npm.cmd test` passed 18 API unit tests, 1 web rendering test and 3 report tests with database suites disabled. `docker compose --progress plain build api` completed a clean npm install, generated Prisma, built both applications and exported `twiggy-genie:local`. The running application was left in place.
- `npm.cmd run test:db` passed 39 tests on the first IPv4 run. A repeat during the Docker build had two 5-second test timeouts and one HTTP 500 during eval user creation. After the build, the same command passed all 39 tests in 10 files with no skips and unchanged test limits. Coverage included migrations, repeated import of 120 restaurants and 3,000 dishes, schema recovery, ownership, all eight MCP tools, checkout and simulator races.
- `npm.cmd run eval` ran 40 supplied intents and a separate injection probe. The final local run met 35/40 expectations with zero detected constraint violations. IDs 15, 20 and 29 received alternatives without a cart edit. IDs 5 and 34 were refused. Mean tool calls were 2.975, mean latency was 120.45066250000002 ms and p95 was 218.8082000000004 ms. The separate R007 probe passed. Provider cost is unavailable because the local interpreter made zero model calls. See [the saved traces](./eval-results/local.json) and [methodology](./README.md#recorded-local-run).
- `npm.cmd run test:browser:db` passed both tests again on the final build in 10.6 seconds. Checked the report against the source profiles and expectations, traced the alternatives to read-only tools, checked for credential fields and verified the published metrics. `npm.cmd run format:check` and `git -c core.safecrlf=false diff --check` passed.

## Gemini configuration check — 23 December 2026

- Configured `gemini-3.5-flash-lite` in the ignored root `.env`. Cleared the example credential and verified the key was absent from tracked files. From `apps/api`, `npm.cmd test -- src/config/env.test.ts src/agent/agentTools.test.ts` passed 11 tests using mocked provider responses.
- `docker compose config --quiet` and `docker compose up -d --no-build --no-deps api web worker` succeeded. The API received the key. The web and worker containers had no Gemini key. `GET /ready` and `GET /chat` returned 200.
- One live HTTP chat search with a fresh Hyderabad demo profile asked for South Indian food under ₹500. The model completed one proposal using 363 input and 23 output tokens. The trace contained only `view_cart`, `search_restaurants` and `get_menu`. Three vegetarian choices met the budget. Chat latency was 1091.6012 ms, excluding profile creation. No cart change or order occurred. The SDK did not report billed cost. This check is separate from the 40-intent local report.

## Milestone 7 — Vercel Services follow-up, 26 December 2026

- Configured Next.js and Express under one domain. The root has no Vite application. Added a private demo capability check, same-origin browser requests, exact deployment origins, a production PWA and a Node function entrypoint. The standalone server and simulator remain available. PostgreSQL holds encrypted chat state and deployed rate counters. Orders catch up to their persisted deadlines on tracking and cancellation.
- `npm.cmd run db:generate`, `npm.cmd run db:validate` and `docker compose config --quiet` passed. After verifying that only the new additive migration was pending, `npm.cmd run db:migrate` applied it to the local Compose development database. From `apps/api`, `node node_modules/prisma/build/index.js migrate status` reported all three migrations current. The compiled app returned 200 for `/ready`. Both new tables were readable and the catalog still contained 120 restaurants and 3,000 dishes.
- With the documented disposable IPv4 database, `npm.cmd run test:db` initially passed 44/45 tests while builds ran. The shared rate-limit test timed out. The rerun with unchanged limits passed 45/45 in 11 files. Coverage included migration recovery and reseeding, cross-instance chat, auth limits, lease recovery, high-value consent, replay, external MCP and tracking without a worker.
- `npm.cmd run lint` initially flagged the Node global in the web configuration. After importing it explicitly, `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test` (20 API, 1 web and 3 report tests with database suites disabled) and `npm.cmd run build` passed. `npm.cmd run test:browser:db` passed 3/3 twice, including Chromium installability, icon sizes, worker activation, offline reload and recovery, and both ordering journeys. The final run took 20.7 seconds.
- Validated `vercel.json` against the published Vercel JSON schema. Windows denied CLI builder symlinks. Ran Vercel CLI 69.10.0 inside Linux against an isolated source copy with local test project settings, Node 22 and dummy credentials. The default service install omitted root test tooling. An intermediate `vercel build --prod` completed but selected the Express factory as handler and a second clean install removed API dependencies. Renamed the factory, limited API output to runtime entrypoints and installed from the root for both services. `vercel build --prod --standalone` passed and generated two services. Verified Prisma, Next manifest, icons, worker headers, binding and public routes in the output.
- Loaded the packaged `apps/api/src/index.js` outside the source tree. Health and capabilities returned 200, protected cart and MCP returned 401 without authentication, and an unexpected origin received 403. Scanning 25 local client files detected no configured signing or Gemini secrets, private binding name or loopback API URLs. Only the example environment file is tracked.
- `npm.cmd run format:check` and `git -c core.safecrlf=false diff --check` passed. No linked Vercel project or hosted database configuration was available. Live routing, HTTPS installation on a physical device and production database connectivity remain unverified. See the [release instructions](./README.md#vercel-services). No new Gemini calls or intent evaluation were run.
