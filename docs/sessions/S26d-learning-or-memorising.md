# S26d: Learning or memorising?

**Goal:** the parents' report (2026-12-21, sealed in the inbox): the exercises repeat, so she learns the answers by heart; she avoids some games; her last Verifica went badly. She likes to memorise something and stick with it, which comes with her dyslexia, so high scores on a small repeated pool prove nothing. Her log (read on the PC, not copied here) backed all three up.

## Rules (agreed with the parents, 2026-12-21)
| # | Rule | Where |
|---|---|---|
| 1 | A game is **memorised** when its last 4 counted sessions (within 14 days) were ≥ 90% right first try and each item came back ≥ 2 times on average | core `memorising.ts` `memorisedGame` |
| 2 | A **Verifica is due** 3 days after the last one (was 7), or 1 day after it while any game is memorised; the first one 3 days after her first answer | core `verificaDue` |
| 3 | When a Verifica is due, **home shows only the Verifica** ("prima questa, poi si gioca"); the album, calm corner and parents' link stay | `Home` `verificaOnly` |
| 4 | **What she missed in her last Verifica is a hard word** in every game until the next one (weight +3, like notebook mistakes) | core `verificaHard`, `PlayScreen` |
| 5 | The next Verifica asks **her last misses first** (≤ 4), then items of the games she is memorising (≤ 4), then the usual pool | core `verificaOrder`, app `verificaSteer` |
| 6 | **Variety:** items of a game's last 2 sessions are drawn 5× less often; mastered sure wins she just played come after other mastered ones (still mastered: confidence first). Hard words (Verifica misses too) and the consolidated unit are exempt: they are meant to come back; a letter game skips variety while a unit is consolidated | core `recentItems`, `varietyFactor`, `buildSession`/`buildCustomSession` |
| 7 | **Her turn for every game:** her first session of each day is the open game she played least in the last 7 days (ties: longest ago); home shows only that game, then she chooses. A Verifica doesn't count as that first session | core `gameTurn`, `Home` `turn` |
| 8 | Parents see **🔍 Learning or memorising?**: memorised games with their numbers, words right in games but missed in the Verifica, sessions of each open game this week, when the next Verifica comes; and a switch for home's rules (3 and 7), on by default | `MemoCard`, setting `homeRules` |

Voicing mix-ups the Verifica shows already count in S23's flags once her class has taught both letters (`swapOf` reads Dettato-style spellings).

## Steps
1. Core `memorising.ts` + `verifica.ts` changes, unit test per rule.
2. Session builder variety (`SessionFocus.recent`, `CustomSessionInput.recent`).
3. App: home (`App.tsx`, `Home.tsx`), sessions (`PlayScreen`), Verifica (`verifica.ts`), parent card, setting `homeRules`.
4. e2e `memorising.spec.ts` (offline): forced Verifica, her turn's game, memorised game → Verifica + parent card + switch. `setStage` switches home's rules off for other specs.

## Done when
`pnpm check` and the e2e suite are green, the PR is merged and deployed.
