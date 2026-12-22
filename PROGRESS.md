# Progress

## Current state

- **Phase:** Milestones 1–5 implemented. Authentication, commerce, and the eight MCP tools passed the database-backed checks below.
- **Implementation approval:** Approved.
- **Workspace:** Initially empty; no existing source, tests, package manifests or project documentation were present.
- **Plan:** Proposed in `PLAN.md`.
- **Architecture:** Proposed in `ARCHITECTURE.md`.
- **Development rules:** Proposed in `AGENTS.md`.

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

## Pending

- Use local testing without a live Gemini key. Prepare local Docker and instructions only.
- Build remaining approved milestones, run their checks, and record exact outcomes here.
- Run at least 25 of the sample intents end to end and add measured metrics to the README.
- Verify the local web app, MCP and API. Public deployment is out of scope.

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

## Known risks and decisions to resolve

- The test-token request has no address coordinates; eval users need deterministic city-center origins for ETA calculation.
- Restaurant data contains both `is_open` and `open_hours`; tests need a fixed/injected clock to avoid time-dependent behavior.
- The allergen field describes listed ingredients only and does not establish protection from kitchen cross-contact.
- Gemini API credentials and public deployment provider are not available in the workspace yet.
- The required public test-token endpoint can create users; limit its rate, validate fields, and document its evaluation-only purpose.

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
