# S33: Dashboard: notebook review, school frontier, mix

**Goal:** parents photograph a notebook page, confirm what was read in a quick tick list, and the result reaches her phone at the next sync.

## Read first
- `docs/TRACKER.md` (handoff notes S20, S22, S31, S32)
- `apps/parent/src/` (S31), `apps/child/src/parent-local/NotebookCard.tsx`, `StageCard.tsx`

## Steps
1. Upload from the phone camera (one or several pages); progress while the server reads them.
2. Review screen per page: page type, date, units seen, words with her spelling and the error tag; everything pre-ticked when confident, **unticked and highlighted when not** (research: a wrong frontier would undo every confidence rule). The parent can fix a word, a tag or the page type.
3. Confirming updates the school units (S20/S22: newest unit, date) and the notebook words (current practice; F errors on taught units weigh most; dettato pages above copy pages; untaught-unit errors dropped).
4. Mix presets as on the phone.
5. The "Which letter this week?" prompt (S22) also offers "take a photo".
6. Playwright tests with a mocked `/notebook`: confident page auto-ticked, low-confidence page needs a tick, the phone gets the words at its next sync (mocked).

## Done when
A confirmed photo changes her next session on the phone: new current words and, if the class moved on, the new unit.
