# Deploying to Cloudflare Workers (free plan) with Supabase

This guide deploys Mission Stars to **Cloudflare Workers** using the [OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare) (`@opennextjs/cloudflare`), connected to a hosted **Supabase** project. It's an alternative to [deployment.md](./deployment.md) (Vercel).

Dashboard menu names and plan limits change from time to time. If a label below doesn't match exactly, look for the closest equivalent, and check Cloudflare's current pricing page before relying on a limit.

## Why Cloudflare Workers

| | Vercel Hobby | Cloudflare Workers Free |
| --- | --- | --- |
| Commercial use (ads, paid features) | Not allowed (needs Pro) | Allowed |
| Free URL | `*.vercel.app` | `*.workers.dev` |
| Static asset bandwidth | Capped | Not billed |
| Dynamic requests | Usage caps | ~100,000 requests/day |
| Worker bundle size | n/a | 3 MiB compressed (10 MiB on Workers Paid, ~$5/month) |
| Next.js support | Native | Through the OpenNext adapter |

Neither plan includes a free custom domain. Cloudflare Registrar sells domains at cost if you want one later.

## How it's set up in this repo

| File | Purpose |
| --- | --- |
| `wrangler.jsonc` | Worker name, entry point (`.open-next/worker.js`), static assets, `nodejs_compat` flag |
| `open-next.config.ts` | OpenNext adapter config. No incremental cache, since every page renders per request |
| `.dev.vars.example` | Optional local variables for the Workers preview |
| `package.json` scripts | `cf:build`, `cf:preview`, `cf:deploy`, `cf:upload`, `cf:typegen` |
| `.gitignore` | Ignores `.open-next/`, `.wrangler/`, `.dev.vars` |

The Next.js app itself is unchanged and still runs with `npm run dev` / `npm run build`. Vercel deploys keep working from the same code.

**Known caveats**

- **`src/proxy.ts` is Node.js middleware.** OpenNext warns that Node.js middleware support on Cloudflare is *experimental*. It was verified locally (session refresh, route gating, sign-in redirect), but re-test after upgrading Next.js or `@opennextjs/cloudflare`.
- **Next.js version:** `@opennextjs/cloudflare` 1.20.x requires `next` `>=16.4.5` (the repo pins `16.4.6`). Check the adapter's peer range before upgrading Next.
- **Bundle size:** the last measured build was about **1.98 MiB gzipped** (limit 3 MiB on the free plan). Check with `npx wrangler deploy --dry-run` after adding large dependencies.
- **No Vercel system variables.** `VERCEL_URL` / `VERCEL_BRANCH_URL` don't exist on Cloudflare, so always set `NEXT_PUBLIC_APP_URL`.
- **Image optimization:** `next/image` optimization isn't configured for Cloudflare. The app doesn't use `next/image` today. If you add it, configure Cloudflare Images or use `unoptimized`.

---

## Part 0: Before you start

- `npm run check` and `npm run db:test` pass locally (see [local-development.md](./local-development.md)).
- The code is pushed to GitHub.
- `.env.local` and `.dev.vars` are **not** committed.
- A hosted Supabase project exists with migrations applied. Follow **Part 1 of [deployment.md](./deployment.md)** (sections 1.1–1.3 and 1.5) if you haven't done it yet. Only the Auth URLs (1.4) differ, and they're covered below.

## Part 1: Create the branch and install the adapter

These steps are already done on the `cloudflare-workers` branch. They're listed so you can repeat them or understand what changed.

```bash
git checkout -b cloudflare-workers
```

```bash
npm install next@16.4.6 eslint-config-next@16.4.6 --save-exact
```

```bash
npm install @opennextjs/cloudflare@latest
```

```bash
npm install -D wrangler@latest
```

Then add `wrangler.jsonc`, `open-next.config.ts`, the `cf:*` scripts, and the `.gitignore` entries listed above.

## Part 2: Test locally in the Workers runtime

`npm run dev` runs on Node.js, not on Cloudflare's runtime, so test with the Workers preview before deploying. It uses `workerd`, the same runtime as production.

1. Make sure `.env.local` has `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (local or hosted Supabase). These `NEXT_PUBLIC_*` values are inlined at build time.
2. Build and start the preview:

   ```bash
   npm run cf:preview
   ```

3. Open the URL it prints (usually `http://localhost:8787`) and check:
   - `/api/health` returns `{"status":"ok"}`
   - `/dashboard` while signed out redirects to `/sign-in?next=%2Fdashboard` (proxy works)
   - Signing in lands on the dashboard with your family's data
4. Optional: check the bundle size against the free limit:

   ```bash
   npx wrangler deploy --dry-run
   ```

   Look for `Total Upload: … / gzip: …`. The gzip number must stay under 3 MiB on the free plan.

## Part 3: Create the Worker in Cloudflare (Git-connected)

1. Sign up or sign in at https://dash.cloudflare.com (free plan, no card required).
2. Go to **Workers & Pages → Create → Import a repository**, and connect your GitHub account and the `starstudent` repository.
3. Configure the build:

   | Setting | Value |
   | --- | --- |
   | Project / Worker name | `mission-stars` (must match `name` in `wrangler.jsonc`) |
   | Production branch | `cloudflare-workers` for now; switch to `main` after you merge |
   | Build command | `npx opennextjs-cloudflare build` |
   | Deploy command | `npx opennextjs-cloudflare deploy` |
   | Non-production branch deploy command | `npx opennextjs-cloudflare upload` (creates preview versions without promoting them) |
   | Root directory | `/` |

4. **Build variables** (Settings → Build → Variables and secrets). These are needed at **build** time because Next.js inlines `NEXT_PUBLIC_*` into the bundle:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (`sb_publishable_…`) |
   | `NEXT_PUBLIC_APP_URL` | `https://mission-stars.<your-subdomain>.workers.dev` (no trailing slash) |
   | `NODE_VERSION` | `22` |

5. Add the same three `NEXT_PUBLIC_*` values as **runtime variables** (Settings → Variables and secrets, type **Text**), so server code reading `process.env` at runtime sees them too.
6. Click **Deploy**. The first build takes a few minutes. Your URL looks like `https://mission-stars.<your-subdomain>.workers.dev`.

> These three values are public by design: the browser needs them, and Supabase Row Level Security protects the data. **Never** add the Supabase `service_role` / secret key or the database password to Cloudflare. The app doesn't use them.

If the URL Cloudflare gives you differs from what you entered for `NEXT_PUBLIC_APP_URL`, fix the variable and redeploy (**Deployments → Retry** or push a commit).

### Alternative: deploy from your machine

```bash
npx wrangler login
```

```bash
npm run cf:deploy
```

This builds with the values in your local `.env.local`, so make sure they point at the **hosted** Supabase project, not `127.0.0.1`. The Git-connected flow above is preferred because it doesn't depend on your local env file.

## Part 4: Point Supabase at the new URL

**Supabase → Authentication → URL Configuration**

- **Site URL**: `https://mission-stars.<your-subdomain>.workers.dev`
- **Redirect URLs**: add `https://mission-stars.<your-subdomain>.workers.dev/**`
  - Keep the Vercel URLs too while both deployments run side by side.
  - Optional for preview versions: `https://*-mission-stars.<your-subdomain>.workers.dev/**`

Keep **Confirm email: off**, as in [deployment.md §1.5](./deployment.md). The app still sends no email.

## Part 5: Verify the live deployment

1. `https://<your-worker-url>/api/health` returns `{"status":"ok"}`.
2. Visiting `/dashboard` signed out redirects to sign-in.
3. Sign up as a new parent, and you land on **Set up your family**.
4. Add a child → create a mission → open the child view → "I did it!" → leave with the PIN → approve in Reviews → check the star balance and dashboard.
5. Change the password in **Settings → Password**, sign out, and sign back in.
6. Check logs in **Workers & Pages → mission-stars → Logs** (observability is enabled in `wrangler.jsonc`).

Keep the Vercel deployment running until everything above passes.

## Part 6: Custom domain (optional, later)

1. Buy or transfer a domain (Cloudflare Registrar sells at cost), or add an existing domain to Cloudflare (free plan).
2. **Workers & Pages → mission-stars → Settings → Domains & Routes → Add → Custom domain**.
3. Update `NEXT_PUBLIC_APP_URL` (build and runtime) to `https://yourdomain.com` and redeploy.
4. In Supabase, set **Site URL** to `https://yourdomain.com` and add `https://yourdomain.com/**` to Redirect URLs.

## Part 7: Shipping changes later

- **Code:** push to the production branch, and Cloudflare builds and deploys. Other branches get preview versions if you set the non-production deploy command.
- **Database:** same process as [deployment.md Part 3](./deployment.md): push migrations with `npx supabase db push` *before* deploying code that depends on them.
- **Dependency upgrades:** after upgrading `next`, `@opennextjs/cloudflare`, or `wrangler`, run `npm run cf:preview` and repeat the Part 2 checks. Bump `compatibility_date` in `wrangler.jsonc` only when you intend to adopt newer runtime behaviour, and test it locally first.

## Free plan limits to watch

- ~100,000 Worker requests per day. Requests for static assets (JS, CSS, icons) are served from assets and don't count the same way.
- Limited CPU time per request on the free plan. Supabase calls are network waits, not CPU, so normal pages fit comfortably.
- 3 MiB compressed Worker size.
- If you outgrow these, **Workers Paid** (about $5/month per account) raises them. Check current pricing.

Supabase Free has its own limits (inactive projects can be paused, limited backups). See [deployment.md §1.7](./deployment.md).

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| Build fails: `peer next@… from @opennextjs/cloudflare` | Next.js version outside the adapter's supported range. Upgrade `next` to a supported patch. |
| Every page errors with "Missing NEXT_PUBLIC_SUPABASE_URL…" | Variables weren't set as **build** variables. Add them under Settings → Build, then redeploy. |
| Deploy fails: Worker exceeds size limit | Bundle over 3 MiB gzipped. Check `npx wrangler deploy --dry-run`, remove heavy dependencies, or move to Workers Paid. |
| Sign-in works locally but redirects to the wrong site in production | Supabase Site URL / Redirect URLs don't include the Workers URL (Part 4). |
| Signed-in pages bounce back to `/sign-in` | Proxy/cookie issue on the Workers runtime. Check the Worker logs, and re-test with `npm run cf:preview`. Node.js middleware support is experimental in the adapter. |
| Works on Vercel, fails on Cloudflare with a Node API error | That API isn't supported by `nodejs_compat`. Check the Worker logs and the Cloudflare Node.js compatibility docs. |
