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

## Project status

Implementation is underway. See [PLAN.md](./PLAN.md) for approved milestones and [PROGRESS.md](./PROGRESS.md) for completed checks. Setup and MCP/evaluation instructions will be expanded as those features are implemented.
