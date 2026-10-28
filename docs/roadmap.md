# Roadmap

## Phase 0 — foundation
- [ ] Confirm name and visual identity.
- [x] Create Next.js app and connect Supabase.
- [x] Configure adult auth and environment-specific redirect URLs.
- [x] Add migrations, explicit RLS policies, and automated RLS tests.
- [x] Set up lint, typecheck, unit tests, and CI.

## Phase 1 — family MVP
- [x] Family workspace and adult profile.
- [x] Adult-managed child profiles.
- [x] Mission CRUD and assignment occurrence generation.
- [x] Child mission list and completion submission.
- [x] Adult review/approval with exactly-once star awards.
- [x] Star ledger and balance view.
- [x] Responsive dashboard with 7-day, 30-day, month-to-date, and custom range.

## Phase 2 — rewards and polish
- [x] Reward catalogue and redemption workflow.
- [x] Atomic balance check and spend operation.
- [ ] Second adult invitation.
- [ ] Export/delete workflow and retention policy.
- [ ] PWA manifest/installability if useful.
- [ ] Accessibility and usability review with real devices.

## Phase 3 — reliability
- [ ] End-to-end tests for parent and child flows.
- [x] RLS negative tests across different families.
- [ ] Database backup/restore rehearsal.
- [ ] Rate limiting and abuse protection.
- [ ] Monitoring and error reporting with privacy-safe logs.
- [ ] Verify current free-tier limits and production suitability.

## Phase 4 — education expansion discovery
- [ ] Interview teachers, daycare staff, administrators, and guardians.
- [ ] Define organization, site, class/group, enrollment, and guardian-link model.
- [ ] Specify teacher permissions and student data visibility.
- [ ] Review institutional privacy, consent, retention, and procurement requirements.
- [ ] Build a separate pilot after the family data boundaries are proven.
