# S26: Games: Scrivi col dito, Dura o dolce?

**Goal:** tracing letters with a finger (writing in stampato maiuscolo, as grade 1 does), and the hard/soft C and G rule.

## Read first
- `docs/TRACKER.md` (handoff notes S10, S18 fixes on capitals, S20, S21)
- `docs/architecture.md` "Adding a game"
- `packages/ui/src/` (components), `apps/child/src/games/bdpq/` (letter items)

## Steps
1. **`ui` `<Trace>`:** pointer events, one SVG stroke path per letter stroke, start dots and arrows, a forgiving tolerance (the stroke counts if most of it stays near the path); no red, a wobbly line just fades. Respects reduced motion. Keyboard/screen-reader fallback: a "Fatto" button that skips (an accessible alternative, not scored).
2. **Stroke paths:** capitals first (stampato maiuscolo is the default until the notebook shows minuscolo: research rule 17), the letters of her taught units; lower case b d p q later, behind the `letterCase` setting.
3. **Scrivi col dito** (`scrivi-dito`, skill `letter-writing`, track lettere): the letter sound/syllables play, she traces, then the letter's syllables are said. Production game (S21).
4. **Dura o dolce?** (`dura-dolce`, skill `c-g-rule`, track sillabe or parole): CA CO CU CHE CHI vs CE CI, and the G equivalents. Shows only when the hard and soft C/G units are taught (S20 units, not a stage).
5. Unit tests (tolerance math, round builders), component test for `<Trace>`, e2e offline for each game (a scripted trace with Playwright's mouse).

## Done when
She can trace her taught capitals and play Dura o dolce offline; both pass e2e.
