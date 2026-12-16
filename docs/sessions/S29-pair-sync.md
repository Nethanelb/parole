# S29: Edge functions: `/pair` and `/sync`

**Goal:** a phone pairs with a family through a 6-digit code, then sends attempts and receives settings, packs and school units, idempotently.

## Read first
- `docs/TRACKER.md` (handoff notes S28)
- `supabase/migrations/` (S28 schema)
- `packages/core/src/types.ts`, `packages/content/src/schema.ts`

## Steps
1. `/pair`: a parent creates a code (6 digits, 10 minutes, single use) in the dashboard (S31; a SQL helper until then); the phone sends it and gets a device token scoped to one child (only its hash is stored).
2. `/sync`: in: a batch of attempts with client ids (+ the device's last sync cursor); out: settings, school units, active packs and the new cursor. Re-sending a batch inserts nothing twice. Zod validation with schemas shared from `core`/`content`; reject unknown fields.
3. Rate limiting per device (simple counter table) and payload size limits.
4. The functions import `@parole/core` (Deno import map or a bundling step: decide and document).
5. Tests: Deno tests for both functions against a local Supabase: pairing, expired and reused codes, duplicate batches, a token for another child, oversized payloads.

## Done when
A device can pair and sync with no duplicates, and the failure cases have tests.
