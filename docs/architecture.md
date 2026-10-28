# Architecture Notes

## Request/data flow

```text
Mobile / desktop browser
        |
        v
Next.js App Router (Vercel)
  - Server Components
  - Server Actions / Route Handlers
  - Authenticated Supabase SSR client
        |
        v
Supabase Auth + Postgres
  - RLS + explicit grants
  - migrations
  - transaction-safe domain functions
```

## Source structure

The implemented layout is documented in `PROJECT_STRUCTURE.md`; the sketch below was the original proposal.

```text
src/
  app/
    (auth)/
      sign-in/page.tsx
      sign-up/page.tsx
    (adult)/
      layout.tsx
      dashboard/page.tsx
      missions/page.tsx
      missions/new/page.tsx
      reviews/page.tsx
      children/page.tsx
      rewards/page.tsx
      reports/page.tsx
      settings/page.tsx
    (child)/
      child/[childId]/page.tsx
      child/[childId]/missions/page.tsx
      child/[childId]/rewards/page.tsx
    api/health/route.ts
    layout.tsx
    page.tsx
    globals.css
  components/
    ui/
    layout/
    forms/
    charts/
  features/
    auth/
    workspaces/
    children/
    missions/
    submissions/
    stars/
    rewards/
    dashboard/
  lib/
    supabase/
      client.ts
      server.ts
      middleware.ts
    auth/
    validation/
    dates/
    errors/
  types/
    database.types.ts
supabase/
  migrations/
  tests/
```

Route names are a proposed layout. Adjust to current Next.js conventions and the actual generated project.

## Authorization model
- Authenticate adults with Supabase Auth.
- Resolve the active workspace on the server from memberships, not from an untrusted form field alone.
- RLS verifies membership for every workspace-owned record.
- Child profile access is mediated by a short-lived, scoped child-view session or server-validated selection. A profile selector alone must not grant adult permissions.
- Use a secure server-side function/transaction for approvals and redemptions.
- Do not expose service-role credentials in browser code.

## Deployment environments
- Local development: `.env.local` and a local/dev Supabase project.
- Preview: separate preview environment variables and ideally a non-production Supabase project.
- Production: protected Vercel environment variables and production Supabase project.
- Never copy production child/family data into development fixtures.
