# Local Development and Testing

This guide runs Mission Stars entirely on your machine: a local Supabase stack (Postgres, Auth, Studio, a fake mail inbox) in Docker, plus the Next.js dev server.

## 1. Prerequisites

| Tool | Version | Check |
| --- | --- | --- |
| Node.js | 20.9 or newer (22 or 24 LTS recommended) | `node -v` |
| npm | 10+ | `npm -v` |
| Docker Desktop | running | `docker info` |
| Git | any recent | `git --version` |

The Supabase CLI is installed as a dev dependency, so you run it with `npx supabase …` (no global install needed).

> **Windows:** Docker Desktop must be started (whale icon in the tray) before `supabase start`. The first start downloads several images and can take 5–10 minutes.

## 2. Install

```bash
git clone https://github.com/<you>/starstudent.git
cd starstudent
npm install
```

## 3. Start the local database

```bash
npm run db:start        # = npx supabase start
```

This applies everything in `supabase/migrations/` and then loads `supabase/seed.sql` (demo data). When it finishes it prints the local URLs and keys. Print them again any time with:

```bash
npx supabase status
```

| Service | URL |
| --- | --- |
| API | http://127.0.0.1:54321 |
| Studio (database UI) | http://127.0.0.1:54323 |
| Mailpit (catches all auth emails) | http://127.0.0.1:54324 |
| Postgres | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |

## 4. Configure environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<"Publishable key" from `npx supabase status`, starts with sb_publishable_>
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

`.env.local` is git-ignored. Never put a secret / service-role key in it — the app doesn't need one.

## 5. Run the app

```bash
npm run dev
```

Open http://localhost:3000 (use `localhost`, not `127.0.0.1`, so auth cookies and redirect URLs line up).

### Demo account (from the seed)

| | |
| --- | --- |
| Email | `parent@example.com` |
| Password | `missionstars` |
| Parent PIN | `1234` |

It has two children (Ava, Leo), three missions, three rewards, and about a week of approved history so the dashboard has numbers.

### Try the whole flow with a fresh account

1. **Sign up** at `/sign-up`. Locally, email confirmation is off, so you go straight to onboarding. The app sends no email (production has no email provider), so there's no reset link; change the password in **Settings → Password** while signed in.
2. **Create your family**: name, timezone, and a 4–6 digit parent PIN.
3. **Add a child** on the Children page.
4. **Create a mission** (Missions → New mission). A one-time mission due today shows up immediately.
5. **Create a reward** (Rewards).
6. **Open the child's view** (Children → "Open …'s view"). Tap **I did it!**. Try visiting `/dashboard` — you're sent back to `/kid`.
7. **Leave child view**: tap "Grown-ups", enter the PIN (a wrong PIN is rejected; 5 wrong tries lock it for 5 minutes).
8. **Review** (Reviews): approve the mission — stars are added once, even if you double-click.
9. Back in the child view, **ask for the reward**; approve it in Reviews and check the balance and history on the child's profile.
10. **Dashboard**: switch between 7 days / 30 days / this month / custom range and filter by child.

## 6. Automated checks

| Command | What it does |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generates Next route types, then `tsc --noEmit` |
| `npm test` | Vitest unit tests (dates/time zones, validation, redirects, error mapping) |
| `npm run build` | Production build |
| `npm run check` | All four of the above |
| `npm run db:test` | pgTAP database tests: cross-family isolation (RLS), exactly-once awards, overspend protection, append-only ledger, timezone boundaries. Requires the local stack running. |

Run `npm run check && npm run db:test` before pushing.

## 7. Database workflow

```bash
npx supabase migration new add_something   # creates supabase/migrations/<timestamp>_add_something.sql
npm run db:reset                           # rebuild local DB from migrations + seed
npm run db:test                            # run pgTAP tests
npm run db:types                           # regenerate src/types/database.types.ts
```

- Never edit a migration that is already applied to your hosted project — add a new one.
- `db:reset` wipes local data (including accounts you created) and re-seeds the demo data.

## 8. Stopping

```bash
npm run db:stop       # stops the Docker containers; data is kept for next start
```

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `Missing NEXT_PUBLIC_SUPABASE_URL…` | Create `.env.local` (step 4) and restart `npm run dev`. |
| `failed to connect to the docker API` | Start Docker Desktop and wait until it says "Engine running". |
| Port 54321/54322 already in use | Another Supabase project is running: `npx supabase stop --all`. |
| Signed in but immediately bounced to `/sign-in` | You opened `127.0.0.1:3000`; use `http://localhost:3000`. Clear cookies for the site if it persists. |
| Stuck in a child's view and forgot the PIN | On the "Grown-ups" screen choose **Forgot the PIN? Sign out**, sign back in with your password, then set a new PIN in Settings. |
| Types out of date after a migration | `npm run db:types`. |
