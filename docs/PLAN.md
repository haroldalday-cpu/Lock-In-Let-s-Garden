# Discipline Garden — Project Plan

Single-user web app (Harold only) that builds discipline through daily tasks, wrapped in a cozy
garden game. Goal: solid web dev fundamentals + a deployed project.

## Core concept

- Tasks grouped by category: Physical, Logical, Recreational (+ custom).
- Task types: binary, quantity (e.g. 20 pages), duration (e.g. 45 min).
- Frequency: daily, specific weekdays, or X times/week. Required vs optional tasks.
- Anti-self-cheating rules: closed days are locked (no retroactive edits); proof (note) for some
  tasks; task edits/deletes take effect next week.

## Garden game layer (V2+)

- Start with an empty garden + one ordinary seed.
- Completing tasks yields resources: Physical → Water, Logical → Sunlight, Recreational → Fertilizer.
  Plants need different mixes.
- Plants: growth stages (seed → sprout → young → mature → flowering) + health.
- Missing tasks: 1 day = wilt (visual only); 2–3 days in a row = health drops; health 0 = plant
  regresses a stage (never deleted).
- Grace tokens as in-game items (e.g. a "rain cloud" that covers a rest day).
- Seeds earned only from tasks, via RNG with rarity tiers (Common/Uncommon/Rare/Legendary), a pity
  system, and guaranteed milestone seeds (e.g. 30-day streak).
- Store: separate coin currency, cosmetics only (pots, fences, paths, lanterns, backgrounds) —
  never growth boosts.
- Idea: visitors (butterflies, birds, bees, frog) attracted by plants/decor.
- Balance numbers kept in config, not hardcoded.

## Visual style

- Soft pastels, chubby rounded shapes, flat illustration with gentle shading, thick friendly
  outlines, small bouncy animations. Own art only.
- Garden rendered as layered images with CSS positioning + CSS animations (no game engine/canvas).
- Fixed palette of 6–8 pastels (tokens in client/src/index.css).

## Tech stack

- Frontend: React + Vite, CSS Modules, react-router
- Backend: Node.js + Express 5 (REST API)
- Database: PostgreSQL (Neon) via Drizzle ORM
- Language: plain JavaScript
- Auth: single bcrypt-hashed password in an env var + express-session (sessions stored in Postgres)
- Hosting: Vercel (frontend, proxies /api to the backend), Render (backend), Neon (Postgres)

## Roadmap

- **V1: task system** — login, category/task CRUD, Today page, close-out + streaks, history. Deploy.
- V2: one plant that grows/wilts
- V3: multiple seeds + RNG
- V4: store, decorations, visitors

## V1 rules (as implemented)

- **Today** is the Manila date of (now − `settings.day_deadline`). Default `00:00` = plain midnight;
  `02:00` would let you log until 2 AM for the previous day.
- **Week** = Monday–Sunday.
- **Active task on day d:** `active_from <= d` and (`archived_on` is null or `d < archived_on`).
- **Due on day d:** `daily` → every day; `weekdays` → listed days (0 = Sun … 6 = Sat).
  `times_per_week` tasks show weekly progress (x / y) but don't affect day scores in V1.
- **Completed:** binary → value ≥ 1; quantity/duration → value ≥ target (duration in minutes).
  Tasks with `requires_note` also need a non-empty proof note.
- **Day result:** score = % of required due tasks completed. `complete` if all are done (or none
  were due), otherwise `failed`. A failed day automatically uses a grace token if that week still has
  one (`grace_tokens_per_week` minus grace days already used that week) → `grace`.
- **Locking:** logs can only be written for today. Past days are read-only (enforced by the server).
- **Lazy close-out:** instead of a midnight cron job (free hosting sleeps), every Today/History
  request closes all unclosed days before today: from the day after the latest `day_records` date
  (or the earliest task `active_from`) up to yesterday.
- **Streak:** consecutive `complete`/`grace` days ending yesterday (today counts once complete).
  Best streak is also reported.
- **Edits take effect next week:** editing a task that has already started archives it from next
  Monday and creates a copy with the changes starting next Monday. A task that hasn't started yet is
  edited in place. Deleting archives from next Monday (hard delete only if it never started).
- **Categories** can't be deleted while tasks still use them.

## Data model (V1)

```
categories   (id, name, color, created_at)
tasks        (id, category_id, title, type[binary|quantity|duration], target_value, unit,
              frequency[daily|weekdays|times_per_week], weekdays int[], times_per_week,
              is_required, requires_note, active_from, archived_on, created_at)
task_logs    (id, task_id, date, value, proof_note, logged_at)   unique(task_id, date)
day_records  (date PK, score, status[complete|failed|grace], closed_at)
settings     (id = 1, timezone, day_deadline, grace_tokens_per_week)
session      (express-session store, managed by connect-pg-simple)
```

Later (V2+): PlantSpecies, Plant, Inventory, Decoration, OwnedDecor.

## Project structure

```
client/   React + Vite — src/pages, src/components, src/api
server/   Express — routes/, db/ (schema + migrations), services/ (close-out, scoring), lib/, scripts/
docs/     PLAN.md, DEPLOY.md
```
