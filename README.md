# Twiggy Genie

Twiggy Genie is a food-ordering application with a shared commerce API, authenticated MCP tools, and a web-based AI ordering assistant.

## Local development

Prerequisites: Node.js 22 or later, npm, and Docker with Compose.

```powershell
npm install
Copy-Item .env.example .env
npm run db:up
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

Implementation is underway. See [PLAN.md](./PLAN.md) for approved milestones and [PROGRESS.md](./PROGRESS.md) for completed checks. Setup and MCP/evaluation instructions will be expanded as those features are implemented.
