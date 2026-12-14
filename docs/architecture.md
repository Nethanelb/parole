# Architecture

A short map of the repo. The full design (content model, game interface, audio, milestones) is in [PLAN.md](PLAN.md); decisions are in [adr/](adr/).

## Folder tree

```
parole/
├─ apps/
│  ├─ child/            Preact + Vite PWA, Italian UI (from S02)
│  └─ parent/           parent dashboard, English UI (milestone 2)
├─ packages/
│  ├─ core/             pure TypeScript: types, language config, progress, weighting, session builder
│  ├─ content/          Zod schemas, loaders and validators; data/<lang>/*.json
│  ├─ ui/               design tokens, self-hosted font, shared Preact components
│  └─ audio-assets/     pre-generated and human clips (clips/) + manifest
├─ tools/
│  ├─ check-deps.mjs    dependency guard (pnpm deps)
│  └─ audio/            TTS adapters, audition, generate, review page (S17–S18)
├─ supabase/            migrations and edge functions (milestone 2)
├─ docs/                plan, tracker, session files, ADRs, this file
└─ prototype/index.html the original one-file prototype: reference only, never built
```

## Dependency rules

| Package | May depend on (inside the repo) |
|---|---|
| `core` | nothing |
| `content` | `core` only |
| `ui` | nothing |
| `audio-assets` | any package, never an app |
| apps | any package |

- Apps depend on packages, **never the other way round**.
- Games never touch Dexie or audio files directly: they receive items and report answers to the session runner.
- `supabase/functions` import `core`, so the same skill-model code runs on the phone and the server.

Enforced by TypeScript project references (a package can only import what its `tsconfig.json` references) and by `tools/check-deps.mjs`, which runs as `pnpm deps` inside `pnpm check`.

## Data flow

```
answer in a game
   → session runner writes an Attempt to the attempts log (Dexie; synced later)
   → core/progress computes mastery, per-word errors and letter confusions from all attempts
   → core/session picks the next session: 50% current, 30% review, 20% preview,
     with the confidence rules (meet round, start and end on a win, ease off after misses)
   → games render the chosen items
```

The attempts log is the single source of truth: progress is always derived from it, never stored separately (see [ADR 0003](adr/0003-attempts-log-source-of-truth.md)).

## Tooling

- `pnpm check` = Biome lint + `tsc -b` + Vitest (projects: `packages/*`, `apps/*`) + dependency guard.
- Biome checks code only; Markdown and `prototype/` are excluded.
- `pnpm e2e` = Playwright (`playwright.config.ts`, project `android` = Pixel 7) against the built child app; specs live in `apps/*/e2e/`.
- Line endings are LF everywhere (`.gitattributes`).

## Child app shell (S02)

- Vite + Preact, base `/parole/` (`BASE_PATH` overrides). Hash router in `apps/child/src/app/router.ts`: `#/`, `#/play/:gameId`, `#/calm`, `#/parent`.
- PWA via `vite-plugin-pwa` (`registerType: 'prompt'`, `clientsClaim` so the first visit already works offline). Precache: app shell, icons and the Andika woff2 files. Runtime: `CacheFirst` for `/clips/` and `/packs/` in cache `parole-audio-v1`.
- The update banner ("C'è una versione nuova ✨" / "Aggiorna") is rendered only by the home screen, never during a game.
- `ColoredWord` takes `isVowel` as a prop, so `ui` stays free of `core`; apps pass `(ch) => isVowel(ch, pack.language)` from `core`.

## Core modules (S06)

All pure and deterministic; everything random takes an `Rng`.

| File | What it holds |
|---|---|
| `types.ts` | `TrackId`, `GameId`, `SkillId`, `AttemptRole`, `Attempt` (no `synced`: that is storage) |
| `rng.ts` | `createRng(seed)` (mulberry32), `shuffle`, `pick`, `weightedPick` |
| `lang.ts` | `LanguageRules` (the slice of content's `LanguageConfig` core needs, so a full config can be passed in), `isVowel`, `confusableOf`, `splitColored`, `pairKey` ("M/N") |
| `progress.ts` | `computeProgress(attempts)` and `applyAttempt(progress, attempt)`: per-word counts, per-skill mastery (first-try accuracy, last 20), letter-pair confusions, stars, new words met per ISO week (UTC) |
| `adaptive.ts` | `wordWeight(word, progress)` = `1 + hard*3 + 2 per recent error + 0.5 per aged error` |

- `computeProgress` sorts by `(ts, id)` and skips duplicate ids, so row order and re-synced rows don't change the result. `applyAttempt` expects attempts in that order (as during play) and returns a new object.
- Preview grace: a miss in a word's first 3 `preview` appearances counts in `ko` but is left out of skill mastery.
- An error "ages" once the word has had 3 correct answers after it (`koRecent` vs `ko`).
- Stars: 1 per first-try correct answer, 1 per meet, 1 bonus the first time a word is tried as a preview.
