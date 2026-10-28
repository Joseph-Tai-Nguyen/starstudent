# Claude Code Project Instructions

Read `AGENTS.md`, `project_context.md`, and `requirements.md` before making changes. `AGENTS.md` contains the canonical engineering and security rules.

## Project summary
Mission Stars is a responsive Next.js web app for family missions, parent-reviewed completion, star balances, rewards, and date-range summaries. The first release is family-focused. Schools and daycare centres are a future multi-tenant expansion.

## Expected stack
- Next.js App Router + React + TypeScript
- Tailwind CSS
- Supabase PostgreSQL, Auth, and RLS
- Vercel hosting
- Zod validation; Vitest/Jest and Playwright as appropriate

## Workflow
1. State the intended approach briefly for non-trivial tasks.
2. Inspect relevant routes, domain modules, migrations, and tests.
3. Implement the smallest complete change.
4. Add/update migrations and tests when data or permissions change.
5. Run lint, typecheck, relevant tests, and build when available.
6. Summarize changed files, checks performed, and known limitations.

## Boundaries
- Do not add school/daycare features to the family MVP unless explicitly requested.
- Do not copy the reference app's protected branding, assets, exact copy, or screen designs. Build an original experience based on the broad product concept.
- Never expose service-role credentials or bypass RLS from browser code.
- Do not mutate star balances without ledger entries.
- Do not make unverified claims about child privacy/legal compliance.
