# S34: Dashboard: progress, export, delete

**Goal:** parents see how she is doing over weeks in plain observations, and can export or delete everything. M2 is done.

## Why (research report, rules 3, 9, 19)
Report observations over time (error types on taught units, how quick she is getting, practice dose), never labels; diagnosis is only possible from the end of classe seconda. Adult involvement is what makes practice apps work, so the dashboard is part of the method.

## Read first
- `docs/TRACKER.md` (handoff notes S16, S18c, S21–S24, S31)
- `apps/child/src/parent-local/stats.ts`, `learning.ts` (the same numbers, now from server attempts)
- the `dataviz` skill, before drawing any chart

## Steps
1. Charts: first-try accuracy over time (line), skills (bars), letter-pair confusions (heatmap, voicing vs mirror from S23), new words met per week, practice days and minutes (S24), fluency trend, trickiest words. Shared stats code moves to `core` so the phone and the dashboard compute the same numbers.
2. The frontiers and gap (S22) and the "talk to the teacher" note, in neutral words.
3. A gentle note after 4 days without practice (dashboard only; nothing on her phone).
4. Data export (JSON of the family's data) and "delete my family" (all rows, devices unpaired, confirmed twice); GDPR text.
5. Tests: stats parity between phone and server code; export contains every table; delete leaves nothing (SQL test).

## Done when
Both parents can follow her progress from their phones, export it, and delete it. Tag `v0.3.0`.
