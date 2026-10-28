# Architecture Decision Records

## ADR-001: Next.js + Supabase + Vercel
**Status:** Accepted (v0.1)

**Decision:** Use Next.js App Router for the responsive web application, Supabase for PostgreSQL/Auth/RLS, and Vercel for hosting.

**Reasoning:** Low operational overhead for an MVP, integrated auth/database, preview deployments, and a clear path to a standard PostgreSQL-backed architecture.

**Trade-offs:** Free-tier limits can change and may not suit a growing or business-critical service. Keep database migrations portable and review vendor limits before launch.

## ADR-002: Adult-managed child profiles
**Status:** Accepted (v0.1)

**Decision:** Child profiles do not require their own email or independent account for MVP.

**Reasoning:** Reduces friction and unnecessary collection of children's contact information.

**Trade-offs:** A profile-switch/PIN flow is not equivalent to strong identity authentication. Child view must be explicitly scoped and unable to invoke adult actions.

## ADR-003: Immutable star ledger
**Status:** Accepted (v0.1)

**Decision:** Represent star earns, spends, and corrections as append-only ledger events.

**Reasoning:** Makes balances explainable and auditable, and supports dispute resolution and reporting.

**Trade-offs:** All awards and redemptions need transaction-safe, idempotent database operations and reconciliation tests.

## ADR-004: Workspace model supports future organizations
**Status:** Accepted (v0.1)

**Decision:** Use a generic workspace and membership model with family as the only enabled MVP workspace type.

**Reasoning:** Avoids a costly future data-model rewrite while keeping the MVP focused.

**Trade-offs:** Do not implement school/daycare UI or complex role semantics until requirements are validated.

## ADR-005: Child view is a PIN-locked device mode
**Status:** Accepted (v0.1)

**Decision:** An adult opens a child's view on their own signed-in device. An httpOnly cookie records the selected child; adult routes and actions refuse while it is set, and leaving requires the parent PIN (bcrypt-hashed, verified in Postgres, 5 attempts then a 5-minute lock). Forgetting the PIN is handled by signing out and back in with the account password.

**Reasoning:** No child accounts or emails (ADR-002), works on a shared tablet, and all data access still runs under the adult's RLS-checked session.

**Trade-offs:** Not strong authentication — a determined user with browser dev tools can clear the cookie, which only returns them to the adult's own session. Separate child devices/pairing can be added later.

## ADR-006: Dynamic rendering without Cache Components
**Status:** Accepted (v0.1)

**Decision:** `cacheComponents` is disabled in `next.config.ts`; every page renders per request.

**Reasoning:** Almost every page is per-user and cookie-driven, so static shells add complexity (Suspense boundaries around every session read) without benefit at this stage.

**Trade-offs:** Revisit if public marketing pages grow or response times need caching.
