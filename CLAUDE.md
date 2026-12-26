# Discipline Garden

Single-user habit/discipline app wrapped in a cozy garden game.
See docs/PLAN.md for full context (concept, stack, data model, roadmap, V1 rules)
and docs/DEPLOY.md for hosting.

Stack: React + Vite (client/), Node + Express 5 (server/), PostgreSQL (Neon) via Drizzle, plain JavaScript.

## How we work

- Claude writes the code; Harold reviews and approves.
- Keep changes in reviewable parts. For each part, give a short summary: what changed,
  key decisions, and how to test it.
- Commit after each tested part. Harold pushes to GitHub himself.
- Ask before anything outward-facing (deploys, accounts, pushing, deleting data).

## Conventions

- Dates for "which day" are `YYYY-MM-DD` strings in Manila time (see server/lib/dates.js).
  Never use local `Date` objects for calendar days.
- Schema changes: edit server/db/schema.js, then `npm run db:generate` (never edit applied migrations).
  Migrations run automatically when the server starts.
- Game balance numbers belong in config/settings, not hardcoded.
- Run `npm run format` (root), `npm test` (server) and `npm run lint` (client) before committing.
