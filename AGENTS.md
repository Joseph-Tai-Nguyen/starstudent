# Agent and Contributor Rules

Canonical engineering rules for Mission Stars. `agents.md` and `CLAUDE.md` point here. Read `project_context.md` and `requirements.md` before implementing features.

## Stack and layout

- Next.js 16 App Router (`src/app`), React 19, TypeScript strict, Tailwind CSS v4.
- Supabase Postgres + Auth + RLS via `@supabase/ssr`. Session refresh and coarse route gating live in `src/proxy.ts` (Next 16 renamed `middleware` to `proxy`).
- Feature code lives in `src/features/<feature>/` (`actions.ts` = Server Actions, `*.tsx` = client forms). Pages in `src/app` stay thin.
- Shared helpers: `src/lib/auth/session.ts` (data access layer: `requireAdult`, `requireChildView`), `src/lib/validation.ts` (zod), `src/lib/dates.ts`, `src/lib/errors.ts`.
- Database: `supabase/migrations/` (schema, RLS, grants, domain functions), `supabase/tests/database/` (pgTAP), `supabase/seed.sql` (local only).

## Security rules

1. **Authorization lives in Postgres.** Every exposed table has RLS. Writes that touch stars, reviews, or assignments go through `SECURITY DEFINER` functions that check `is_workspace_member()` and run in one transaction. Hiding a button is not security.
2. **Every Server Action re-checks the session** with `requireAdult()` (adult actions) or `requireChildView()` (child actions). Never trust a workspace or child id from the browser; resolve the workspace from membership and the child from the httpOnly child-view cookie.
3. **Child view is a device lock, not an account.** Adult routes and actions must refuse while the child-view cookie is set. Leaving child view requires the parent PIN (`verify_parent_pin`, rate-limited).
4. **Never expose service-role/secret keys.** Only `NEXT_PUBLIC_SUPABASE_URL` and the publishable key may be `NEXT_PUBLIC_`. The app does not need a secret key at all.
5. **Grants are an allow-list.** New tables must `enable row level security`, add explicit policies, and explicitly `grant` only what the app needs. Supabase grants broad defaults on new objects — revoke them in the same migration. New functions: `revoke execute ... from public, anon, authenticated` then grant to `authenticated` only if callable from the app. Always `set search_path = ''` on functions.
6. **Errors:** return friendly messages via `friendlyError()`; never send raw database errors to the browser. Don't log tokens, passwords, or child data.

## Star ledger rules

- `star_ledger` is append-only (a trigger blocks UPDATE/DELETE/TRUNCATE). Correct mistakes with a new `adjustment` or `reversal` entry.
- Balances are always derived from the ledger (`child_balances` view). Never store or overwrite a balance column.
- Awards are exactly-once: `star_ledger.submission_id` and `redemption_id` are unique, and review functions are idempotent.
- Spending locks the child row (`select ... for update`) before checking the balance so concurrent requests can't overspend. Keep the lock order child → redemption.

## Dates and time zones

- Store timestamps as `timestamptz` (UTC). Calendar dates (`due_on`, ranges) are evaluated in the workspace timezone.
- Dashboard ranges are inclusive dates: `from 00:00 local <= ts < (to + 1 day) 00:00 local`. Keep `docs/metrics.md` in sync with `dashboard_metrics()`.

## Database change workflow

1. `npx supabase migration new <name>` — never edit a migration that has been pushed to a shared/hosted database.
2. Add/extend pgTAP tests in `supabase/tests/database/` for any RLS, grant, or ledger change, including a cross-family negative test.
3. `npm run db:reset && npm run db:test`, then `npm run db:types` to regenerate `src/types/database.types.ts`.
4. Production changes ship only through migrations (`npx supabase db push`), not dashboard edits.

## Before you finish a change

Run `npm run check` (lint, typecheck, unit tests, build) and `npm run db:test`. Summarize changed files, checks run, and known limitations.

## Product boundaries

- Family MVP only. Don't add school/daycare UI or roles unless explicitly requested (the `workspace_type` enum exists for later).
- Positive, age-appropriate copy in the child view. No public rankings, ads, tracking, or unnecessary child data (no child email, birth date, or location).
- Original branding and UX — don't copy the reference app's assets, copy, or screens.
- Don't make claims about legal/privacy compliance.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
