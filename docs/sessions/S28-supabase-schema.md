# S28: Supabase project and schema

**Goal:** an EU Supabase project with migrations, tables and row-level security, tested so that a parent can never read another family's data.

## Read first
- `docs/TRACKER.md` (handoff notes; follow-ups)
- `docs/PLAN.md` (backend and privacy sections only)
- `packages/core/src/types.ts` (`Attempt`), `apps/child/src/data/db.ts` and `settings.ts` (what the phone stores)

## Before starting
The user creates the Supabase project (EU region, e.g. Frankfurt) and gives Claude the project ref; the service key stays in Supabase and in a git-ignored `.env`. Ask for it if it isn't in the prompt.

## Steps
1. `supabase/` folder (CLI config, `migrations/`), linked to the project; README section on running it locally (`supabase start`).
2. Tables: `families`, `parents` (auth user → family, at most 2), `children` (first name or nickname + birth year only), `devices` (pairing, token hash), `attempts` (mirror of `Attempt` + `device_id`, `client_id` unique for idempotent sync), `school_units` (taught units + newest + date: S20's setting), `settings` (mix, letter case, test mode off), `notebook_pages` (no image: date, page type, extracted words, error tags, confidence, confirmed), `lesson_packs`, `audio_review`.
3. Row-level security on every table: a parent sees only their family; devices write only their child's attempts (through the edge functions in S29, not direct table access).
4. SQL tests (pgTAP or the CLI's test runner): the access rules, including a parent trying to read another family's children and attempts, and a device token from another child.
5. A CI job runs the migrations and SQL tests against a local Supabase (Docker in GitHub Actions); keep it separate from the child app's checks if it's slow.
6. `docs/architecture.md`: data model and access rules.

## Done when
Migrations apply cleanly, every table has RLS, and the cross-family tests pass in CI.
