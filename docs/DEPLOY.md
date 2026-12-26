# Running and deploying Discipline Garden

The pieces:

| Piece            | Where                 | Notes                                                    |
| ---------------- | --------------------- | -------------------------------------------------------- |
| Database         | Neon (Postgres)       | `main` branch = production, `dev` branch = local testing |
| API (`server/`)  | Render, free web plan | Runs migrations on every start                           |
| Site (`client/`) | Vercel                | Forwards `/api/*` to Render (`client/vercel.json`)       |

Because Vercel forwards `/api` to Render, the browser only ever talks to the Vercel domain, so
the login cookie is a normal first-party cookie and no CORS setup is needed.

---

## 1. Local setup (needed once, before the server will start)

The server refuses to start without a login password. In `server/`:

```
npm run hash-password
```

Type the password you want to log in with. Paste the two printed lines into `server/.env`,
next to `DATABASE_URL`. Keep the single quotes around the hash.

Then run the app with two terminals:

```
cd server && npm run dev      # API on http://localhost:3000
cd client && npm run dev      # site on http://localhost:5173
```

Checks: `npm test` (server), `npm run lint` (client), `npm run format:check` (root).

## 2. Neon: separate production from testing

Right now there's a single database, which will become production.

1. In the Neon SQL editor (on `main`), remove the old Push-ups test task. It has no logs:
   ```sql
   DELETE FROM tasks WHERE title = 'Push-ups';
   ```
2. **Branches → Create branch** named `dev`, from `main`. It's a full copy for experimenting.
3. Copy the `dev` branch's connection string into your **local** `server/.env` as `DATABASE_URL`
   (change `sslmode=require` to `sslmode=verify-full`).
4. Keep the `main` connection string for Render (step 3).

From now on, local testing never touches your real history.

## 3. Render: the API

1. Push your latest commits to GitHub.
2. In Render: **New → Blueprint**, then pick the GitHub repo. Render reads `render.yaml`
   (Node, Singapore region, free plan, `server/` folder).
3. When it asks for the secret values:
   - `DATABASE_URL`: the Neon **main** connection string (with `sslmode=verify-full`)
   - `APP_PASSWORD_HASH`: the hash **without** the surrounding quotes
   - `SESSION_SECRET`: the long hex string (you can make a fresh one with `npm run hash-password`)
4. Wait for the deploy, then open `https://<your-service>.onrender.com/api/health`.
   You should see `{"status":"healthy"}`.

## 4. Vercel: the site

1. In `client/vercel.json`, replace `REPLACE-WITH-YOUR-RENDER-SERVICE` with your Render
   service's name (the part before `.onrender.com`). Commit and push.
2. In Vercel: **Add New → Project**, import the repo, set **Root Directory** to `client`.
   Vercel detects Vite (build `npm run build`, output `dist`). Deploy.
3. Open the Vercel URL and log in with your password.

## 5. Check the deployed app

- Logging in works, and a refresh keeps you logged in.
- Add a task, log it on Today, and reload: the value is still there.
- A deep link like `/history` loads directly (the second rewrite in `vercel.json`).
- The next day, History shows yesterday's result.

## Good to know

- **Cold starts:** Render's free plan sleeps after ~15 minutes idle, and the first visit can take
  up to a minute. The app shows "Waking up the garden…" and retries automatically. That's also
  why close-out is lazy instead of a midnight job.
- **Updates:** pushing to `main` redeploys both Render and Vercel. Database migrations apply
  automatically when the server restarts.
- **Schema changes:** edit `server/db/schema.js`, run `npm run db:generate`, commit the new file
  in `server/db/migrations/`. Never edit a migration that has already run.
- **Forgot the password:** run `npm run hash-password` again and update `APP_PASSWORD_HASH`
  on Render (and in your local `.env`).
