# Product and Technical Requirements

## 1. Scope

### In scope for MVP
- Responsive mobile-first web UI.
- Adult authentication and family workspace creation.
- Adult-managed child profiles without requiring child email accounts.
- Create, edit, archive, assign, and schedule missions.
- Child view to list due missions and submit completion.
- Adult review: approve or decline a submission and award stars.
- Star balance and complete transaction history.
- Family reward catalogue and redemption requests.
- Adult approval/decline of reward redemptions.
- Dashboard with selectable date range and child filter.
- Basic settings: family name, timezone, child profile management, adult membership.
- Security controls: RLS, role checks, validation, rate limiting where appropriate, safe errors.
- Automated tests for critical domain and authorization behavior.

### Out of scope for MVP
- Native iOS/Android applications.
- School/daycare administration, classes, enrollment, and teacher permissions.
- Paid subscriptions, billing, and complex reward marketplace.
- Social feeds, public leaderboards, advertising, and child-targeted tracking.
- AI-generated parenting recommendations.
- Push notifications and complex recurring schedule engine unless explicitly prioritized.
- Offline writes and multi-device conflict resolution.

## 2. Functional requirements

### Authentication and workspace
- **FR-001:** An adult can sign up, sign in, sign out, and recover access using the selected Supabase Auth flow.
- **FR-002:** An authenticated adult can create a family workspace.
- **FR-003:** Workspace data is accessible only to authorized workspace members.
- **FR-004:** A workspace owner/admin can invite a second adult in a later MVP increment; invitation tokens must be random, expiring, single-use, and stored safely.

### Child profiles
- **FR-010:** An adult can create and edit a child profile with a display name and optional avatar/icon.
- **FR-011:** Child profiles do not require email addresses or independent registration for the MVP.
- **FR-012:** An adult can switch to a child view with a deliberate adult-controlled mechanism.
- **FR-013:** A child view can read only the selected child's assigned missions, approved star balance, and eligible rewards.

### Missions
- **FR-020:** An adult can create a mission with title, optional description, proposed star value, active state, and optional due date/recurrence.
- **FR-021:** A mission can be assigned to one or more child profiles.
- **FR-022:** A child can see assigned mission occurrences in a simple list.
- **FR-023:** A child can submit a completion for an eligible occurrence.
- **FR-024:** A child cannot approve their own submission or award themselves stars.
- **FR-025:** An authorized adult can approve or decline a pending submission with optional feedback.
- **FR-026:** Approval creates exactly one star ledger entry; duplicate approval attempts do not double-award.
- **FR-027:** Mission states and transitions are validated server-side and, where feasible, at the database level.

### Stars and rewards
- **FR-030:** The app displays a child's current star balance and ledger history.
- **FR-031:** Ledger events include earn, spend, adjustment, and reversal/correction types.
- **FR-032:** Adults can create, edit, deactivate, and set the cost/limits for family rewards.
- **FR-033:** A child can request a reward redemption if eligible.
- **FR-034:** An authorized adult can approve or decline a redemption request.
- **FR-035:** Approval atomically verifies the available balance and creates a single spend ledger entry.
- **FR-036:** A ledger entry is not silently edited or deleted to correct a past event; create a compensating event.

### Dashboard and reporting
- **FR-040:** Adult dashboard supports preset ranges (7 days, 30 days, this month) and a custom date range.
- **FR-041:** Adult can filter the dashboard by child or view the whole family.
- **FR-042:** Dashboard shows at least: missions completed, completion rate for due assignments, stars earned, stars spent, pending reviews, and reward redemptions.
- **FR-043:** Each metric uses a documented definition and date basis. The dashboard displays the active date range.
- **FR-044:** Date ranges are evaluated in the workspace timezone with explicit start/end boundary handling.
- **FR-045:** Empty data ranges produce helpful empty states rather than misleading zero denominators.

### Usability and accessibility
- **FR-050:** Main workflows work at mobile, tablet, and desktop widths.
- **FR-051:** All actions are keyboard accessible and have visible focus states.
- **FR-052:** Forms provide inline validation and accessible error messages.
- **FR-053:** The child experience uses clear, positive, age-appropriate language and avoids shame-based messaging.
- **FR-054:** Loading, empty, success, error, and slow-network states are implemented for key workflows.

### Play & Learn games and time limits
- **FR-060:** The child view includes a Play & Learn area optimized for tablets (such as iPad Pro 11") and children aged 5+.
- **FR-061:** Play & Learn includes Math Challenges (progressive levels with Practice Quest and solo personal-best Star Sprint), Colouring Studio (categorized public-domain line art with paint-bucket fill and Apple Pencil drawing), English & French Reading Challenges, and English & French Writing & Tracing (single-line guides with Apple Pencil).
- **FR-062:** Game progress is saved automatically in compact form so children can pause and resume later.
- **FR-063:** Adults can configure separate weekday and weekend daily play time limits per child; only Play & Learn pages count toward and are locked by the limit (Missions and Rewards remain accessible).
- **FR-064:** Play time is measured server-side via heartbeats; adults can grant extra minutes for the day inline using the rate-limited parent PIN, or reset today's timer from the child's profile.
- **FR-065:** Consistent with FR-024, completing a game round never awards stars directly: when enabled (daily bonus cap > 0), it creates a pending Play & Learn bonus request for adult approval in Reviews.
- **FR-066:** Approved game bonuses are recorded in `star_ledger` under a separate `game_bonus` entry type and reported separately from mission `stars_earned` on the dashboard.

## 3. Non-functional requirements

- **NFR-001 Security:** RLS is enabled on all exposed application tables with explicit policies and grants.
- **NFR-002 Authorization:** Workspace role checks happen server-side and are not based solely on client-supplied IDs.
- **NFR-003 Secrets:** Service-role keys and database passwords are server-only and never committed.
- **NFR-004 Integrity:** Star awards and redemptions are transaction-safe and idempotent.
- **NFR-005 Privacy:** Collect only information needed for the feature; do not require child email, exact birth date, or location in MVP.
- **NFR-006 Reliability:** Database changes are versioned migrations; production changes are not made only by manual dashboard edits.
- **NFR-007 Maintainability:** TypeScript strict mode, feature-oriented modules, documented domain rules, and automated tests.
- **NFR-008 Performance:** Avoid unbounded queries; paginate histories and index common workspace, child, status, and date filters.
- **NFR-009 Accessibility:** Aim for WCAG 2.2 AA; verify with manual keyboard/screen-reader checks and automated tools.
- **NFR-010 Portability:** Keep the application deployable on standard Next.js hosting and PostgreSQL-compatible services where practical.
- **NFR-011 Observability:** Log operational errors without logging secrets, authentication tokens, or unnecessary child data.
- **NFR-012 Backup/recovery:** Define backup, restore, export, and deletion procedures before real family data is considered production-critical.

## 4. Dashboard metric definitions (initial proposal)
- **Missions completed:** count of approved mission submissions whose approval timestamp falls within the selected period.
- **Completion rate:** approved or completed due assignments divided by all eligible assignments due during the period. Define treatment of declined, skipped, and cancelled assignments before implementation.
- **Stars earned:** sum of positive earn ledger entries created during the period.
- **Stars spent:** sum of spend ledger entries during the period, displayed as a positive number.
- **Pending reviews:** current count of submissions awaiting adult review; this is a current-state metric, not a historical period metric.
- **Rewards redeemed:** count of approved redemptions during the period.

## 5. Future school/daycare requirements (not MVP)
- **FTR-001:** Organization workspaces with sites/locations, classes/groups, and staff memberships.
- **FTR-002:** Role scopes for organization admin, site admin, teacher/caregiver, student, and parent/guardian.
- **FTR-003:** Student enrollment and teacher assignment are explicit and auditable.
- **FTR-004:** Teachers access only assigned classes/groups and students.
- **FTR-005:** Parent/guardian access requires verified linkage and organization policy.
- **FTR-006:** Organization-specific retention, consent, reporting, and data export/deletion rules.
- **FTR-007:** Organization-level policy controls for star/reward systems and whether rewards are allowed.
- **FTR-008:** Avoid cross-organization data leakage; test RLS boundaries across tenants.
- **FTR-009:** Institutional deployments require a separate privacy, legal, security, and procurement review.

## 6. Acceptance criteria for MVP release
- A new adult can sign up, create a family, add a child, create a mission, and assign it.
- Child profile can submit a mission without adult privileges.
- Adult can approve once; repeated requests do not add extra stars.
- Reward redemption fails safely when balance is insufficient and cannot overspend under concurrent requests.
- Family A cannot read or mutate Family B data, including by changing IDs in a request.
- Dashboard date range filters return correct metrics at timezone boundaries.
- RLS and critical business rules have automated tests.
- App passes lint, typecheck, tests, and production build.
- No real child data or secrets are present in repository history.
