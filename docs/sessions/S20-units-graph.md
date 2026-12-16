# S20: Units and their prerequisites (the class's own order)

**Goal:** the curriculum becomes a set of **units** with prerequisite edges instead of 12 fixed stages, and parents tick the units her class has done, in the class's own order (N L P R first, or M P B L…). The default order is only a prior. Her sessions don't change for a family that keeps the old order.

## Why (research report)
Italy sets no grade 1 syllabus; four common schemes agree only on a partial order: vowels before consonants, continuants before most stops, all simple consonants before hard/soft C/G, CHE/CHI and CE/CI before CIA/GIA, then GN, GLI, SC, QU/CQU; doppie, accento and apostrofo last. Lettere ponte and sillabe inverse (AR, IN, E-M-MA) are a unit of their own. See `docs/research/italian-grade1-progression.md`, "Italy sets no grade 1 syllabus" and rules 2, 10, 17.

## What exists
`packages/content/data/it/curriculum.json` (12 ordered stages), `computeStage` (content `stage.ts`), core `curriculum.ts` (`CurriculumPosition`, current/preview/review pools), `progression.ts` (`playPosition`, `unlocked`), the parent `StageCard`.

## Read first
- `docs/TRACKER.md` (handoff notes S05, S07, S18b)
- `docs/research/italian-grade1-progression.md` (first section and the rules table)
- `packages/content/data/it/curriculum.json`, `packages/content/src/stage.ts`, `schema.ts`
- `packages/core/src/curriculum.ts`, `progression.ts`
- `apps/child/src/parent-local/StageCard.tsx`, `apps/child/src/data/settings.ts`

## Steps
1. **Rules table first**, agreed with the user before code: the unit list, each unit's letters/patterns, the prerequisite edges and the default order. Units: the 5 vowels; one per consonant (its CV syllables); lettere ponte / sillabe inverse; clusters (PR TR ST, MP/MB…); hard C/G; H; CHE CHI GHE GHI; soft CE CI GE GI; CIA CIO CIU / GIA GIO GIU; GN; GLI; SCE SCI; QU / CQU; doppie; accento; apostrofo.
2. **Content:** `units.json` (id, label, block, letters or patterns, `requires`, `defaultOrder`) with a schema; `computeUnits(word)` = every unit a word needs; the validator checks the graph is acyclic and lists units with too few words (don't add words or audio here: list them as follow-ups; empty units are skipped). Keep `curriculum.json` as the stage → units mapping for now. Update `pnpm content:review`.
3. **Core:** `units.ts`: `taughtFromStage(stage)` (old position → units), `readableWith(units)`, `nextUnits(graph, taught, n)` (default order, prerequisites respected). The session pools take a set of taught units; a golden test proves that every old stage gives the same pools as before (same seeds).
4. **Data:** setting `schoolUnits` (ids + the newest one + date set), migrated from `position` on first read; `PROGRESS_SHAPE` only if `Progress` changes.
5. **Parent area:** the Class stage card becomes "What has her class done?": units grouped by block, tick in any order (prerequisites ticked automatically, with a note), mark "this week's" newest. Keep "Set her back".
6. Unit tests for each rule; e2e: tick N L P R (no M): Il suono della lettera and Il treno delle sillabe play N L P R, never M.

## Done when
Parents can follow her class's real order, sessions follow it, and a family on the default order sees no change.
