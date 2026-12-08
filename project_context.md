# Project Context

## Product
**Working title:** Mission Stars  
**Category:** Family routines / chores / positive reinforcement  
**Primary experience:** Parents create missions; children complete them; parents review and award stars; stars can be exchanged for family-defined rewards.  
**Platforms:** Responsive web app / PWA-friendly experience across phones, tablets, and desktop browsers. No native app required for the MVP.

## Reference and originality
The product concept is inspired by the broad mission, stars, and rewards framework described in the Mission! Chores and Rewards App listing. Build an original product: distinct name, visual identity, interaction design, content, and code. Do not copy the reference app's assets, exact screens, or proprietary copy.

## Target users
### MVP: families
- **Parent/guardian:** owns a family workspace, manages children, missions, star awards, rewards, and reports.
- **Child profile:** adult-managed profile with a simple task list and star/reward view. The MVP should not require a child email address.
- **Second adult:** optional invited adult with defined family-level permissions.

### Future: education organizations
- **Organization administrator:** manages an organization, sites/rooms/classes, policies, and memberships.
- **Teacher/caregiver:** manages assigned classes/groups and student profiles, missions, approvals, and reports within granted scope.
- **Student:** sees assigned missions and their own progress according to age-appropriate permissions.
- **Parent/guardian:** may receive permitted updates for linked students, subject to organization policy and consent requirements.

## Product principles
1. Positive reinforcement, not punishment or shame.
2. Child-friendly and touch-friendly interactions.
3. Clear adult review and accountability for star changes.
4. Minimal collection of children's personal information.
5. Private-by-default progress; no public child rankings in the MVP.
6. Reports must explain the selected date range and what each metric means.
7. Security boundaries must be enforced by PostgreSQL RLS and trusted server-side operations.

## Architecture
- Next.js App Router for pages, layouts, server components, and server actions/route handlers.
- Supabase Auth for adult sign-in.
- Supabase PostgreSQL as system of record.
- Supabase RLS to enforce workspace membership and role boundaries.
- `@supabase/ssr` for cookie-aware Next.js clients.
- Vercel for application hosting and preview deployments.
- Version-controlled SQL migrations in `supabase/migrations/`.
- Domain logic grouped by feature under `src/features/` or `src/lib/domain/`.

## Multi-tenancy strategy
Use a generic `workspaces` concept with `workspace_type = 'family' | 'school' | 'daycare'` and workspace memberships. In the MVP, only `family` workspaces are enabled in the UI. This creates a future expansion path without implementing institutional workflows prematurely.

Avoid assuming that a child is globally owned by one adult forever. A child/student profile belongs to a workspace; cross-workspace linking should be a deliberate future capability with consent and access rules.

## Key domain entities
- `profiles`: adult identity/profile tied to Supabase Auth.
- `workspaces`: family now; organization types later.
- `workspace_members`: adult membership and role in a workspace.
- `child_profiles`: adult-managed child profile in a workspace.
- `missions`: reusable mission definitions/templates.
- `mission_assignments`: dated occurrence or assignment for a child.
- `mission_submissions`: child completion submission and adult review state.
- `star_ledger`: immutable audit trail for earn/spend/adjustment events.
- `rewards`: workspace reward catalogue.
- `reward_redemptions`: request and approval workflow.
- `child_game_settings`: per-child Play & Learn weekday/weekend time limits, daily bonus cap, language, and levels.
- `child_game_usage_daily`: server-measured daily Play & Learn time and PIN-granted bonus minutes.
- `child_game_progress`: compact save/resume state per child × game × item.
- `game_bonus_requests`: pending Play & Learn bonus star requests reviewed by adults (recorded in `star_ledger` as `game_bonus`).
- Future: organizations, sites, classes/groups, enrollments, invitations, guardian links, audit events, notification preferences.

## Important business rules
- A mission template is not itself a completed event. Use dated assignments/occurrences for completion tracking.
- Star value is proposed by the mission and confirmed by an authorized adult at approval time.
- Each submission may be awarded at most once.
- Star balance is ledger-derived or updated only through a transaction-safe database operation.
- Redemption is atomic and must reject insufficient balances.
- Parent/guardian can see all child profiles in their family workspace; a child view is restricted to the selected profile.
- Every server operation must verify the current authenticated user and workspace role.
- Dashboard date filters use a documented timezone and inclusive/exclusive boundary convention.
- Deleted records with financial-like history should usually be archived/soft-deleted rather than physically removed.

## Deployment assumptions
- Vercel Hobby and Supabase Free are acceptable for development and a small MVP, but their limits, sleep/pausing behavior, quotas, data retention, backups, and commercial-use terms can change. Verify current terms before relying on them for a production service.
- Keep the app portable: do not make the domain model depend on Vercel-only APIs unless necessary.
- Use preview, staging, and production environments with separate Supabase projects when feasible.
- Configure authentication redirect URLs for localhost, preview deployments, and production.

## Open decisions
- Final app name, domain, logo, and design system.
- Adult sign-in method (email/password, magic link, or OAuth).
- Child profile switch: adult-controlled PIN, QR/pairing, or simple profile selector with adult gate. Do not treat a short PIN as strong account authentication.
- Mission recurrence rules and time zone behavior.
- Whether star balances may be adjusted downward and which roles may do so.
- Reward approval thresholds and limits.
- Notification channel (in-app first; email/push later).
- Data retention, export, deletion, and consent workflows.
- Minimum supported browsers and PWA/offline expectations.
- Whether/when to add school/daycare multi-tenancy and billing.
