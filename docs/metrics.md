# Dashboard Metric Definitions

Computed by the `dashboard_metrics(workspace, from, to, child)` Postgres function. The dashboard page shows the same definitions under "What do these numbers mean?".

## Date range

- `from` and `to` are **inclusive calendar dates** in the workspace timezone (Settings → Timezone).
- A timestamp belongs to the range when `from 00:00 local <= timestamp < (to + 1 day) 00:00 local`.
- Presets: last 7 days (today and the 6 days before), last 30 days, this month (1st of the month to today). Custom ranges are capped at 366 days.
- Example: in `America/Toronto` (UTC−5 in January), an entry at `2026-01-15 04:59 UTC` counts on Jan 14; one at `05:00 UTC` counts on Jan 15. Covered by `supabase/tests/database/domain_and_rls.test.sql`.

## Metrics

| Metric | Definition | Date basis |
| --- | --- | --- |
| Missions completed | Submissions with status `approved` | `reviewed_at` in range |
| Completion rate | Approved assignments ÷ non-cancelled assignments due in the range, up to today. Declined-then-not-redone and never-submitted assignments count as not completed. Shows "—" when nothing was due. | `due_on` in range, capped at today |
| Stars earned | Sum of `earn` ledger entries (approved missions only) | `created_at` in range |
| Game bonus stars | Sum of `game_bonus` ledger entries (approved Play & Learn bonuses) | `created_at` in range |
| Stars spent | Sum of `spend` ledger entries, shown as a positive number | `created_at` in range |
| Adjustments | Net sum of `adjustment` and `reversal` entries | `created_at` in range |
| Rewards redeemed | Redemptions with status `approved` | `reviewed_at` in range |
| Waiting for review | Pending mission submissions + pending Play & Learn bonus requests | Current state (ignores dates) |
| Reward requests | Pending redemptions | Current state (ignores dates) |
| Balance now (per child) | Sum of all ledger entries for the child | All time |

## Assignment generation

Recurring missions are templates. Dated `mission_assignments` are created on demand by `ensure_assignments()` — when the child view loads (last 31 days: today plus 30 earlier days, so one-time and specific-weekday missions can still be finished; earlier daily missions are only shown for the past week) and when the dashboard loads (the selected range). Assignments are never created:

- for future dates,
- for dates before the child was linked to the mission (editing a mission doesn't create back-dated chores),
- for archived children or paused/archived missions.

When a mission is edited, paused, or archived, open assignments from today onward that no longer match are marked `cancelled` and excluded from the completion rate.
