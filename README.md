# Mission Stars

A responsive, mobile-first web app that helps families turn household responsibilities into positive routines using **missions**, **stars**, and **rewards**.

> **Working title:** Mission Stars. Confirm naming and trademark availability before public launch. The product takes inspiration from the general mission-and-reward concept; it uses its own UX, copy, branding, and implementation.

## What's in version 0.1

- **Adult accounts** — email/password sign-up, sign-in, sign-out, and signed-in password change (Supabase Auth). The app sends no email, so there's no email confirmation or password-reset link.
- **Family workspace** — name, timezone, and a parent PIN, created during onboarding.
- **Child profiles** — managed by the adult (name, avatar, colour). No child email or account.
- **Missions** — one-time, daily, or specific weekdays; star value; assigned to one or more children; pause, edit, archive. Each scheduled day becomes a dated assignment.
- **Child view** — an adult opens a child's view on a device; the child sees today's missions, taps **I did it!**, and can ask for rewards. Adult pages are locked until the parent PIN is entered (5 wrong tries → 5-minute lockout).
- **Reviews** — approve (adjustable stars + kind note) or send back to try again. Awards are exactly-once.
- **Star ledger** — append-only history per child; manual adjustments with a reason; balances are always derived.
- **Rewards** — family catalogue, optional "needs a grown-up's OK", atomic redemption that can't overspend.
- **Dashboard** — 7 days / 30 days / this month / custom range, whole family or one child; definitions in [docs/metrics.md](./docs/metrics.md).

Not yet included: inviting a second adult, data export/deletion workflow, notifications, PWA install, school/daycare features (see [docs/roadmap.md](./docs/roadmap.md)).

## Stack

- **Web:** Next.js 16 (App Router, Server Actions, `proxy.ts`), React 19, TypeScript (strict), Tailwind CSS v4
- **Data/Auth:** Supabase Postgres + Auth + Row Level Security, `@supabase/ssr`
- **Validation:** zod
- **Tests:** Vitest (unit), pgTAP via `supabase test db` (RLS and domain rules)
- **Hosting:** Vercel + Supabase

## Quick start

Full instructions: **[docs/local-development.md](./docs/local-development.md)**

```bash
npm install
npm run db:start                 # local Supabase in Docker (needs Docker Desktop running)
cp .env.example .env.local       # then paste the publishable key from `npx supabase status`
npm run dev                      # http://localhost:3000
```

Demo login (local only): `parent@example.com` / `missionstars`, parent PIN `1234`.

## Deploying

Step-by-step for Supabase and Vercel: **[docs/deployment.md](./docs/deployment.md)**
Cloudflare Workers (free plan, allows commercial use): **[docs/deployment-cloudflare.md](./docs/deployment-cloudflare.md)**

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` · `typecheck` · `test` | ESLint · TypeScript · Vitest |
| `npm run check` | lint + typecheck + test + build |
| `npm run db:start` · `db:stop` · `db:reset` | Local Supabase stack |
| `npm run db:test` | pgTAP database tests |
| `npm run db:types` | Regenerate `src/types/database.types.ts` from the local DB |

## Environment variables

See [`.env.example`](./.env.example). Only the Supabase project URL, the publishable (anon) key, and the app URL are needed — all safe for the browser. The app never uses a service-role/secret key; don't add one. Never commit `.env.local`.

## How security works

- **Postgres enforces access.** Every table has RLS; cross-family references are impossible thanks to composite foreign keys. Anything that changes stars or review state goes through `SECURITY DEFINER` functions that check membership and run in a single transaction (see `supabase/migrations/`).
- **Server Actions re-check the session** and resolve the workspace from membership, never from form input.
- **Child view** is an httpOnly cookie that restricts an adult's session on a shared device. It is a convenience lock, not strong authentication.
- **Ledger integrity:** append-only (trigger-enforced), unique per submission/redemption, and spending locks the child row before checking the balance.

## Documentation map

- [`AGENTS.md`](./AGENTS.md) — canonical engineering, security, and ledger rules (also read by coding agents)
- [`CLAUDE.md`](./CLAUDE.md), [`agents.md`](./agents.md) — pointers to `AGENTS.md`
- [`project_context.md`](./project_context.md) — product context and architecture decisions
- [`requirements.md`](./requirements.md) — product and technical requirements
- [`PROJECT_STRUCTURE.md`](./PROJECT_STRUCTURE.md) — where things live
- [`docs/local-development.md`](./docs/local-development.md) — run and test locally
- [`docs/deployment.md`](./docs/deployment.md) — deploy to Supabase + Vercel
- [`docs/deployment-cloudflare.md`](./docs/deployment-cloudflare.md) — deploy to Supabase + Cloudflare Workers
- [`docs/metrics.md`](./docs/metrics.md) — dashboard metric definitions
- [`docs/architecture.md`](./docs/architecture.md), [`docs/decisions.md`](./docs/decisions.md), [`docs/roadmap.md`](./docs/roadmap.md)
- [`docs/git-workflow.md`](./docs/git-workflow.md) — push rejections and keeping `cloudflare-workers` in sync with `main`

## Principles

Positive reinforcement only, no public rankings or ads, minimal child data, timestamps stored in UTC and shown in the family's timezone, and every star change explainable from the ledger. Review applicable privacy requirements (e.g. Canadian privacy law) before launch — this project is not legal advice or a compliance certification.
