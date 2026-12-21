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

## Project status

Implementation is underway. See [PLAN.md](./PLAN.md) for approved milestones and [PROGRESS.md](./PROGRESS.md) for completed checks. Setup and MCP/evaluation instructions will be expanded as those features are implemented.
