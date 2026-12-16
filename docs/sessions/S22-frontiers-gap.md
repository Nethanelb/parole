# S22: Two frontiers and the gap (pace from her, position from school)

**Goal:** the app compares what the class has taught (school frontier, S20) with what she has mastered (her frontier, S21) and decides each session's new material from the gap, so she is never pushed to chase the teacher's pace below the success band that protects her confidence.

## Why (research report, rules 4, 8, 12, 13, 17, 18)
- Keep rolling session accuracy about 85–95% and success on new items about 80%; surround each new item with 3–6 known ones.
- **Gap rule:** gap = taught units she hasn't mastered. Gap ≤ 1: the 50/30/20 mix as designed, preview the next 1–2 units. Gap 2–3: preview 0, "current" = the **oldest** unmastered school unit. Gap > 3 for over 2 weeks: same plan, plus a neutral parent note suggesting a talk with the teacher. Never preview more than 2 units past the school frontier.
- **Pace:** slow down when rolling accuracy stays below ~80% over 2 sessions, when new items fail at the next session, or when time on mastered items rises: halve new items (min 1), easier game types, more known items. Speed up (up to 3 new items) only after several sessions above 95% with retention holding.
- No digrammi preview before hard C/G is taught; no doppie before the simple consonants are done.
- No school update for over 2 weeks: ask the parents "Which letter this week?"; at most drift the school frontier slowly along the default order, shown to parents as "assumed".

## What exists
S18b's `unlocked` step and Sfida move her ahead of the class; the mix sliders; `buildSession` confidence rules; `sessionWentBadly`.

## Read first
- `docs/TRACKER.md` (handoff notes S07, S18b, S20, S21)
- `docs/research/italian-grade1-progression.md` ("Two frontiers and a gap")
- `packages/core/src/session.ts`, `curriculum.ts`, `progression.ts`, `units.ts`, `mastery.ts`
- `apps/child/src/session/PlayScreen.tsx`, `apps/child/src/parent-local/StageCard.tsx`, `LearningCard.tsx`

## Steps
1. **Rules table first** with the user, including how S18b's Sfida and `unlocked` fit (likely: Sfida stays the child-facing "move on" moment, and her frontier replaces `unlocked`).
2. **Core `plan.ts`:** `frontiers(schoolUnits, progress, now)` → `{ school, hers, gap, oldestUnmastered }`; `sessionPlan(...)` → which units feed current/review/preview and how many new items, from the gap and the pace rules. Pure; one unit test per rule; simulated learners from S21 run through it (the stalled one gets preview 0 and consolidation, never a wall of new items).
3. `buildSession` takes the plan; the confidence rules still win (sure wins first and last, never 2 previews in a row, easy item after 2 misses).
4. **Parent area:** "Her frontier and the class": taught vs mastered units, the gap in plain words ("consolidating R before anything new"), the stale-update prompt, the gap > 3 note (neutral, no labels). Child UI unchanged.
5. Architecture doc: "Frontiers and pace (S22)"; e2e: a class 3 units ahead of her mastery gets no preview rounds and practises the oldest unit.

## Done when
New material follows the gap and her recent success, parents can see why, and every rule has a unit test.
