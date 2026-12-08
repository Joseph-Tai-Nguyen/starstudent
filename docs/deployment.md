# Deploying to Supabase and Vercel

You'll set up a hosted **Supabase** project (database + auth), apply the migrations, then import the GitHub repo into **Vercel** and point it at Supabase.

Dashboard menu names change from time to time. If a label below doesn't match exactly, look for the closest equivalent.

**Before you start**

- `npm run check` and `npm run db:test` pass locally (see [local-development.md](./local-development.md)).
- The code is pushed to GitHub.
- `.env.local` is **not** committed (it's in `.gitignore`).

---

## Part 1 — Supabase

### 1.1 Create the project

1. Go to https://supabase.com/dashboard → **New project**.
2. Pick a name (e.g. `mission-stars-prod`) and a **region** close to your families (for Canada, a Canadian region if one is offered).
3. Generate a strong **database password** and save it in a password manager. You need it once to link the CLI.
4. Wait for the project to finish provisioning.

> Tip: create a second project (e.g. `mission-stars-staging`) for Vercel preview deployments, so testing never touches real family data.

### 1.2 Collect the values the app needs

From the project's **Connect** dialog or **Project Settings → API Keys / Data API**:

| Value | Looks like | Used as |
| --- | --- | --- |
| Project URL | `https://gekdngwlcwdxvzanwwrc.supabase.co` | `NEXT_PUBLIC_SUPABASE_URL` |
| Publishable key | `sb_publishable_…` | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| Project ref | `gekdngwlcwdxvzanwwrc` (the subdomain) | `supabase link` |

If your project only shows **legacy** keys, the `anon` key works in place of the publishable key. **Never** use the `service_role` / secret key in this app.

### 1.3 Apply the database migrations

From the repo folder on your machine:

```bash
npx supabase login                               # opens a browser to authorize the CLI
npx supabase link --project-ref <project-ref>    # prompts for the database password
npx supabase db push                             # lists pending migrations, confirm with Y
npx supabase migration list                      # Local and Remote columns should match
```

`db push` applies `supabase/migrations/*.sql` only. It does **not** run `supabase/seed.sql`, so no demo accounts are created in production. Don't add `--include-seed` for a real project.

Then open **Advisors → Security Advisor** in the dashboard and confirm there are no RLS warnings for the `public` tables.

### 1.4 Configure Auth URLs

**Authentication → URL Configuration**

- **Site URL**: your production URL, e.g. `https://mission-stars.vercel.app` (update this later if you add a custom domain).
- **Redirect URLs** — add:
  - `https://mission-stars.vercel.app/**`
  - `https://*-<your-vercel-team-slug>.vercel.app/**` (preview deployments; skip if previews use a separate staging project and add it there instead)
  - `http://localhost:3000/**` (optional — lets you test the hosted project from your machine)

The app sends links back to `<app URL>/auth/confirm`; if that URL isn't allowed here, Supabase falls back to the Site URL and the link won't sign the user in.

### 1.5 Configure email sign-in (no outgoing email)

The app is hosted on the Vercel Hobby plan with **no email provider**, so it never relies on sending email: no confirmation links and no password-reset links. Parents sign up and go straight to onboarding; they can change their password only while signed in (**Settings → Password**). The sign-up form and onboarding remind them of this, and `/forgot-password` explains it.

**Authentication → Sign In / Providers → Email**

- Email provider: **enabled** (email + password is still the sign-in method).
- **Confirm email: off** — required. If it's on, Supabase waits for a confirmation email that never arrives and the new account can't sign in.
- Minimum password length: **8** (matches the app's validation).

### 1.6 Email templates and delivery (not used)

The token-hash templates in `supabase/templates/` and the `/auth/confirm` route are kept only for a future setup with a custom SMTP provider (e.g. Resend, Postmark, Amazon SES under **Authentication → Emails → SMTP Settings**). Re-enabling email would also mean bringing back a forgot-password flow; until then, leave them alone.

If a parent is locked out, an admin can help from the Supabase dashboard (**Authentication → Users**) after confirming the request came from the account's email address.

### 1.7 Plan limits

Free projects can be paused after a period of inactivity, and backup/restore options vary by plan. Check the current Supabase pricing page before relying on the free tier for real family data.

---

## Part 2 — Vercel

### 2.1 Import the repository

1. Go to https://vercel.com/new and **import** your GitHub repository.
2. **Framework preset**: Next.js (auto-detected). **Root directory**: the repo root. Leave build/install commands at their defaults (`npm run build`, `npm install`).
3. Before clicking Deploy, open **Environment Variables** (next step).

### 2.2 Environment variables

| Name | Value | Environments |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL from 1.2 | Production, Preview, Development |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key from 1.2 | Production, Preview, Development |
| `NEXT_PUBLIC_APP_URL` | `https://mission-stars.vercel.app` (your production URL, no trailing slash) | **Production only** |

Notes:

- Vercel warns that the `NEXT_PUBLIC_` prefix exposes a value to the browser. That's expected for all three variables above. **Keep the prefix and choose the "Config" (non-secret) type** when Vercel asks. The app reads them in the browser and in the proxy, and Row Level Security protects the data, not these values. Never accept this for a secret: if Vercel ever shows the warning for a service-role/secret key or a database password, don't add that variable.
- Leave `NEXT_PUBLIC_APP_URL` **unset for Preview**. The app then uses Vercel's `VERCEL_BRANCH_URL` system variable so any absolute links point back to the preview itself. (System variables are exposed by default; if you turned that off, turn it back on under Project Settings → Environment Variables.)
- If you created a staging Supabase project, give **Preview** the staging URL and key instead.
- `NEXT_PUBLIC_*` values are baked in at build time. After changing one, **redeploy**.
- Do not add a Supabase secret/service-role key or database password to Vercel. The app doesn't use them.

### 2.3 Node.js version

**Project Settings → Build and Deployment → Node.js Version**: 22.x or 24.x.

### 2.4 Deploy and verify

1. Click **Deploy** (or push to `main`; every push redeploys, every PR gets a preview URL).
2. Check `https://<your-app>/api/health` returns `{"status":"ok"}`.
3. Sign up → you should land straight on **Set up your family**, with the "Remember your password" notice.
4. Walk through: add a child → create a mission → open the child's view → "I did it!" → leave with the PIN → approve in Reviews → check the dashboard.
5. In **Settings → Password**, change the password (current password required), sign out, and sign back in with the new one.

If the production URL Vercel gave you differs from what you put in 1.4 / 2.2, fix both (Supabase Site URL + Redirect URLs, and `NEXT_PUBLIC_APP_URL`) and redeploy.

### 2.5 Custom domain (optional)

1. Vercel → Project → **Settings → Domains** → add your domain and follow the DNS steps.
2. Update `NEXT_PUBLIC_APP_URL` (Production) to `https://yourdomain.com` and redeploy.
3. In Supabase, set **Site URL** to `https://yourdomain.com` and add `https://yourdomain.com/**` to Redirect URLs.

---

## Part 3 — Shipping changes later

**Code-only changes:** push to GitHub. Vercel builds a preview for PRs and deploys `main` to production.

**Database changes:**

1. Create a new migration (`npx supabase migration new …`), add pgTAP tests, run `npm run db:reset && npm run db:test` locally, and regenerate types (`npm run db:types`).
2. If you have a staging project: `npx supabase link --project-ref <staging-ref> && npx supabase db push`, then test a preview deployment.
3. Production: `npx supabase link --project-ref <prod-ref> && npx supabase db push`.
4. Push/merge the code. For changes that add things (new tables, columns, functions), push the migration **before** deploying code that uses it. For Play & Learn (Phase 1), ensure both `20261208000000_ledger_game_bonus_type.sql` and `20261208000100_play_and_learn_foundation.sql` are pushed before deploying the app. For removals, deploy the code that stops using the old thing first, then migrate.

Never change production schema by hand in the dashboard — it puts the database out of sync with `supabase/migrations/`.

---

## Pre-launch checklist

- [ ] Confirm email is **off** (the app can't send email).
- [ ] Site URL and Redirect URLs match the real domain.
- [ ] Security Advisor shows no RLS warnings; `npm run db:test` passes.
- [ ] Only `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_APP_URL` are set in Vercel.
- [ ] Previews use a staging Supabase project (or you accept that previews hit production data).
- [ ] Backup/restore approach decided for your Supabase plan.
- [ ] Privacy notice, data retention and deletion process reviewed for your target markets (see `project_context.md`; this project makes no compliance claims).

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| After sign-up the parent sees "Your account was created…" instead of onboarding, then sign-in says the account isn't activated | **Confirm email** is still on in Supabase → turn it off (1.5). For accounts already stuck, confirm them under **Authentication → Users**. |
| "Something went wrong" on every page after sign-in | Migrations not applied → `npx supabase db push`. Check `npx supabase migration list`. |
| Vercel build fails on type errors after a migration | Regenerate types locally with `npm run db:types` and commit. |
| Sign-in works on production but not previews | Preview URL pattern missing from Supabase Redirect URLs, or Preview env vars not set. |
