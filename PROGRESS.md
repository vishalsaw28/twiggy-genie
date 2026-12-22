# Progress

## Current state

- **Phase:** Milestone 2 complete — migration, catalog seed, rollback/reseed integration gate, type check and quality checks passed.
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

- Confirm Gemini credential configuration and eventual hosting provider/region.
- No Milestone 2 exit-gate work remains.
- Build remaining approved milestones, run their checks, and record exact outcomes here.
- Run at least 25 of the sample intents end to end and add measured metrics to the README.
- Deploy and verify the public API, MCP endpoint and Genie web app.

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
