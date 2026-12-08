# Project Structure

```text
.
├── .github/workflows/ci.yml        # lint, typecheck, unit tests, build + pgTAP DB tests
├── src/
│   ├── proxy.ts                     # session refresh + route gating (Next 16 "proxy", formerly middleware)
│   ├── app/
│   │   ├── page.tsx                 # landing (redirects signed-in users)
│   │   ├── layout.tsx, globals.css  # root layout, design tokens
│   │   ├── (auth)/                  # sign-in, sign-up, forgot-password (notice only), update-password (→ /settings)
│   │   ├── auth/confirm/route.ts    # email link handler — unused while the app sends no email
│   │   ├── onboarding/              # create family (name, timezone, parent PIN)
│   │   ├── (adult)/                 # dashboard, reviews, missions, children, rewards, settings
│   │   ├── kid/                     # child view: missions, Play & Learn games, rewards, PIN exit, cookie reset
│   │   └── api/health/route.ts
│   ├── features/                    # per feature: actions.ts (Server Actions) + client forms
│   │   ├── auth/  workspaces/  children/  missions/  reviews/  rewards/  kid/  games/
│   ├── components/
│   │   ├── ui/                      # Button, Field, Card, SubmitButton, useFormAction…
│   │   ├── layout/adult-nav.tsx
│   │   └── child-avatar.tsx
│   ├── lib/
│   │   ├── supabase/                # server client, proxy client, env
│   │   ├── auth/                    # session/DAL (requireAdult, requireChildView), redirects
│   │   ├── dates.ts                 # timezone-aware date helpers (+ tests)
│   │   ├── validation.ts            # zod schemas (+ tests)
│   │   └── errors.ts                # DB error code → friendly message
│   └── types/database.types.ts      # generated: npm run db:types
├── supabase/
│   ├── config.toml                  # local stack config
│   ├── migrations/                  # schema, RLS, grants, domain functions
│   ├── tests/database/              # pgTAP tests (npm run db:test)
│   ├── templates/                   # auth email templates — unused while the app sends no email
│   └── seed.sql                     # local demo data only
├── docs/                            # local-development, deployment, metrics, architecture, decisions, roadmap
├── AGENTS.md / agents.md / CLAUDE.md
├── project_context.md, requirements.md
└── .env.example
```

## Key database objects

| Object | Purpose |
| --- | --- |
| `workspaces`, `workspace_members` | Family (future: school/daycare) and adult membership |
| `workspace_private` | Hashed parent PIN + lockout state; no direct access |
| `child_profiles` | Adult-managed child profiles |
| `missions`, `mission_children` | Mission templates and who they're for |
| `mission_assignments` | One row per mission × child × due date |
| `mission_submissions` | "I did it!" + adult review |
| `star_ledger`, `child_balances` | Append-only star history; derived balances |
| `rewards`, `reward_redemptions` | Catalogue and requests |
| `child_game_settings`, `child_game_usage_daily`, `child_game_progress`, `game_bonus_requests` | Play & Learn weekday/weekend limits, server-measured usage, save/resume state, and adult-reviewed bonus requests |
| `create_family`, `save_mission`, `submit_assignment`, `review_submission`, `request_redemption`, `review_redemption`, `adjust_stars`, `verify_parent_pin`, `dashboard_metrics`, … | Transaction-safe domain functions |
