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
│  ├─ sealed/           seal/unseal report text with a public key (WebCrypto; S19c)
│  └─ audio-assets/     pre-generated and human clips (clips/) + manifest
├─ tools/
│  ├─ check-deps.mjs    dependency guard (pnpm deps)
│  ├─ audio/            TTS adapters, audition, generate, review page (S17–S18)
│  ├─ report-reader/    `pnpm reports`: reads the parents' reports (S19c; inbox since S23b)
│  ├─ report-server/    the report inbox's edge functions, bundled for Deno; `pnpm reports:deploy` (S23b)
│  └─ wordbank/         `pnpm words:import`: candidates → filters → words-bank.json (S22b)
├─ supabase/            migrations (the report inbox since S23b; the rest in milestone 2)
├─ docs/                plan, tracker, session files, ADRs, this file
└─ prototype/index.html the original one-file prototype: reference only, never built
```

## Dependency rules

| Package | May depend on (inside the repo) |
|---|---|
| `core` | nothing |
| `content` | `core` only |
| `ui` | nothing |
| `sealed` | nothing |
| `audio-assets` | any package, never an app |
| apps | any package |

- Apps depend on packages, **never the other way round**.
- Games never touch Dexie or audio files directly: they receive items and report answers to the session runner.
- `supabase/functions` import `core`, so the same skill-model code runs on the phone and the server.

Enforced by TypeScript project references (a package can only import what its `tsconfig.json` references) and by `tools/check-deps.mjs`, which runs as `pnpm deps` inside `pnpm check`.

## Data flow

```
answer in a game
   → session runner calls attemptsRepo.add(attempt): log row + progress snapshot, one transaction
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

## Measure, focus, don't reward memory (S18c)

Rules in `core/src/adaptive.ts` (need), `progress.ts` (remembered) and `progression.ts` (checks), unit-tested in `need.test.ts`.

| What | Rule |
|---|---|
| Measured | `Attempt.tries` (taps until right; fewer if she left the round) and `pictureShown`, both optional so old rows stay valid; `responseMs` as before. The runner saves the attempt once the round is **won** (or when she leaves it half-way, from a layout-effect cleanup). Time is a quiet signal: never shown to her, never a timer, never fewer stars. |
| Remembered | A first-try right answer < `REMEMBER_WINDOW_MS` (30 min) after a scored miss on the same item: `remembered` += 1 (its star is the finished round's, S22e), but no `ok`, no error aging, nothing for skill mastery, pairs or levels. Next day it counts as normal. |
| Kept per item / skill | `WordProgress.lastKoTs`, `remembered`, `recentTries` and `recentMs` (last 5); `SkillProgress.recentMs` (last 30). `Progress.shape` = `PROGRESS_SHAPE` (2): a stored snapshot of another shape is rebuilt from the log. |
| Need | `itemNeed = (wordWeight + extraTries + slowness + staleness) × (isSolid ? 0.5 : 1)`. `extraTries` = mean(tries − 1), max 2. `slowness`: item median time vs her median for the game's skill (`GameDef.skill`): > 1.5× → 0.5, > 2× → 1 (needs ≥ 3 item and ≥ 10 skill times). `staleness`: +0.25 a day after 3 days unseen, max 1 (`SessionInput.now`; default her last answer). `isSolid` = mastered and not slow. |
| Using it | `buildSession` and custom sessions draw current/review items by `itemNeed` (was `wordWeight`); sure wins, previews and the after-miss swap are unchanged. Letter games take the look-alike she mixes up most (`byConfusion` over `progress.pairs`, passed as `RoundContext.pairs`). `focusItems` lists what comes next (parent view). |
| Against pictures | `hidePicture(role, level)`: a `check` round at level ≥ 2 sets `RoundContext.noPicture`; single-picture games show 👂 (`NO_PICTURE`), picture-choice games show written words (`withoutPicture`); Leggi e trova keeps its pictures (they are the meaning). `buildCheck`'s first bag is least-practised first. Meet cards rotate the example word (`meetCard(item, pack, variant = meets)`), Il suono della lettera's hint plays the sound + a random example word. Every game with a choice list moves the answer (`games/picture.test.ts`); Treno build carriages are shuffled. |
| Parents | "How she is learning" card (`parent-local/learning.ts` from the whole log): per letter (`sound:x`, `see:x`, `hear:x`) recent vs earlier first-try %, tries, typical time and trend, status (needs practice / getting there / solid); focus sentence; week-by-week history (answers, first try, tries, time). |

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
| `adaptive.ts` | `wordWeight(word, progress)` = `1 + hard*3 + 2 per recent error + 0.5 per aged error`; `isMastered` ("secure": sure wins and easy items only); the need score `itemNeed` and its parts (S18c, see below) |
| `mastery.ts` | Strict mastery (S21): `isMasteredStrict`, `masteredUnits`, production games, family days (`dayNumber`), "slow but right" (`slowItems`) |
| `review.ts` | Leitner boxes folded from the log (S21): `BOX_DAYS`, `dueItems`, `isDue` |
| `pace.ts` | Her pace from recent sessions (S22): `splitSessions`, `sessionPace` (slow / normal / fast, with reasons) |
| `plan.ts` | Two frontiers and the gap (S22): `frontiers`, `driftSchool`, `schoolStale`, `trackWideGap`, `learningPlan` |

- `computeProgress` sorts by `(ts, id)` and skips duplicate ids, so row order and re-synced rows don't change the result. `applyAttempt` expects attempts in that order (as during play) and returns a new object.
- Preview grace: a miss in a word's first 3 `preview` appearances counts in `ko` but is left out of skill mastery.
- An error "ages" once the word has had 3 correct answers after it (`koRecent` vs `ko`).
- Stars (S22e): 1 per **finished** round (meets, retries and hints included), none for a round she left (`Attempt.left`). 10 stars fill a jar; a full jar lets her pick a prize sticker (core `rewards.ts`: `fullJars`, `jarFill`, `startMark`, `prizeOwed`; app settings `prizes` + `jarMark`, `data/prizes.ts`). The mark keeps picks to one at a time; the first mark leaves one welcome pick; a clear sets it to the jars left (undo restores it).
- Answer times over `MAX_COUNTED_MS` (60 s) stay out of every time record and the pace rule (`timeCounts`).

## How sessions are built (S07)

`buildSession(input)` in `core/src/session.ts` returns `PlannedRound { itemId, role, gameId? }[]`. Word pools come from `core/src/curriculum.ts`, which takes a `SessionPack` (the `words` + `curriculum` slice of content's `LessonPack`) and a `CurriculumPosition { stageId, setBy, ts }`:

- **current**: words at her stage, plus every notebook word;
- **preview**: base words from the next 2 stages;
- **review**: words from earlier stages that are hard (notebook misspellings, passed in as `hard` ids) or have errors, weighted by `wordWeight`.

Steps, one exported and tested function per rule:

1. **Sure wins** (`pickSureWins`): rounds 1 and last are `surewin` on secure words (`isMastered`: ≥ 2 first-try right answers, no recent error; not strict mastery, which takes days). If there are too few, the easiest current, then earlier, words (`easiest`: lowest weight, most right answers).
2. **Mix** (`effectiveMix`, `splitCounts`): the other `length − 2` scored rounds are split 50/30/20 by default, each role within 1 of its exact share; leftovers after rounding go to roles at random in proportion to what was rounded off, so averages match the mix. `lastSessionStruggled` halves the preview share (the rest goes to current). An empty pool gives its share to current; a short pool is topped up from the others.
3. **Preview** (`planPreview`): a preview word she hasn't met gets a `meet` round (`gameId: 'meet'`) and later a `preview` round in an easy game. **Meet rounds come on top of `length`**, so a session is 6 scored rounds plus 0–1 meet rounds with the default mix. A game with `allowsPreview: false` gets no preview words.
4. **Order** (`arrangeRounds`): the current and review rounds are shuffled, and each `meet`/`preview` round goes in its own gap between them, so two never touch; meets come before their word's preview round.
5. **Eligibility**: with a `game: GameDef { id, eligible(items), allowsPreview }`, only the words it accepts are used and every round carries its id; without one, `gameId` is left out and the runner picks a game (an easy one for `preview`). No word appears twice, apart from a meet and its preview round.

During play, `adjustAfterMiss(plan, index, missStreak, progress)` (`core/src/adjust.ts`) turns the next round into a `surewin` on an easy known word after 2 misses in a row (dropping a meet's later preview round if the meet is replaced), and returns `offerCalm: true` from 3 misses.

## Problem reports and the event log (S19c)

- **Event log.** `src/log/` `logEvent(kind, data)` writes to the Dexie `events` store (v2) without waiting or throwing. Logged: `app-start` (version, online, installed), `screen`, `session-start` (planned rounds, check, test mode), `round` (game, n, item, role, level, answer), `miss` (item, picked, try), `session-end`, `calm`, `audio-fail` (clip, why), `error` (window errors, unhandled rejections), `warn` (every `console.warn('[parole] …')`), `online`/`offline`, `update-ready`/`update-applied`, `pause` (why: button / hidden) / `resume`, `prize` (S22e). Only the newest 3,000 are kept (`eventsRepo.prune`, which never touches attempts). Answers themselves stay in the attempts log: a report merges both into one timeline.
- **Reports.** `src/report/build.ts` makes the texts (pure): a problem report (note, the round as shown and answered, device, the last two hours' timeline) and the week summary. `collect.ts` loads and stores them in the `reports` store; `send.ts` seals them.
- **Sealing.** `@parole/sealed`: ECDH P-256 with a fresh key per report → AES-GCM 256 over the deflated text, `PAROLE1.` + base64url. The app holds only the public key (`src/report/publicKey.json`); the private key is in the git-ignored `tools/report-reader/.env` (keep a copy in a password manager: without it reports can't be read). The repo is public, so this is what keeps her data private.
- **Sending (S23b).** `src/report/upload.ts` posts each report the inbox hasn't confirmed (`uploadedTs` unset) to `report-submit`, sealed, with a `uid` saved before the first try (a retry is stored once). It runs at start-up, on `online`, after every save and on "Send now"; a failure leaves the row waiting. Plain `fetch`, no SDK; test builds post to `https://inbox.parole.test` (e2e answers it). Copy puts the sealed body on the clipboard. Before S23b, Send opened a GitHub issue and marked the row sent without knowing it was filed: none ever arrived, so those rows send again.
- **Inbox (S23b).** Supabase (EU), table `reports` (`supabase/migrations/`, RLS on with no policies: only the functions, with the service role, touch it; the service role's grants are explicit, since newer projects don't add them). `tools/report-server` holds the two functions as plain `Request → Response` code (`inbox.ts`, tested with Vitest) bundled by esbuild for Deno: `report-submit` (public; checks shape, `PAROLE1.` prefix, ≤150,000 characters, 30 reports an hour in all; CORS for the live app) and `reports-read` (header `x-parole-reader-key` = secret `PAROLE_READER_TOKEN`; unseals with secret `PAROLE_REPORT_KEY`; `POST {done: [ids]}` marks read). `pnpm reports` reads it (terminal only: never commit the output); in a cloud session the network proxy adds the reader token.
- **During play (S23b).** The runner's top bar has a faint 🐞 (`report/HoldBug.tsx`): held 3 s it pauses the game (`pause` why `report`) and opens `PlayReport` (English) about the round on screen (the runner keeps the round's log event); `PlayScreen` saves it with `reportFromPlay`. In test mode (`testMode` prop, `HoldBug tap`) the 🐞 is opaque and a tap opens it: the parent is playing, not her.

## Child data layer (S08)

All storage in the child app lives in `apps/child/src/data/` and is imported through `src/data/index.ts`. Nothing else imports Dexie or `db.ts`; `pnpm deps` fails if a file outside `data/` does.

Dexie database `parole`, version 2 (`SCHEMA_V1` + `SCHEMA_V2` in `db.ts`):

| Store | Key and indexes | Holds |
|---|---|---|
| `attempts` | `&id, ts, synced, itemId` | the attempts log: core `Attempt` + `synced: 0\|1` |
| `progress` | `&key` | one row `{ key: 'snapshot', progress, lastAttemptTs }`, a cache of `computeProgress` |
| `settings` | `&key` | `{ key, value }`: `childId`, `deviceId`, `position`, `mix`, `album` (word ids at her last album visit), `storagePersisted`, `audioPreloaded`, `lastSessionStruggled` |
| `localWords` | `&id` | notebook words typed by the parents: `NotebookWord` = content `Word` + `wrote` (her misspelling, `''` if none) (S16) |
| `missingClips` | `&clipId, count, lastTs` | audio clips that were missing at play time; `missingClipsRepo.record(clipId)` (S09) |
| `events` (v2) | `++id, ts` | the event log, newest 3,000 (`eventsRepo`, S19c) |
| `reports` (v2) | `++id, ts` | the parents' saved reports: plain text, summary line, `sentTs` (Copy), `uid` and `uploadedTs` (the inbox, S23b) (`reportsRepo`, S19c) |

Repositories (each also has a `createXRepo(() => db)` factory, used by tests):

- `attemptsRepo.add(attempt)` writes the row (`synced: 0`) and the updated snapshot (`applyAttempt`) in **one** `rw` transaction and resolves only after it commits. If the snapshot is missing, stale, or the attempt is older than the snapshot (clock moved back), the whole log is folded instead. A duplicate id rejects.
- `progressRepo.get()` returns the snapshot when `snapshot.progress.attempts` equals the number of rows; otherwise it rebuilds from the log and stores the result. `clear()` drops only the cache, never log rows.
- `settingsRepo.get/set` are typed by `Settings` with defaults (`position`: first curriculum stage, `setBy: 'auto'`; `mix`: `DEFAULT_MIX`). `childId` and `deviceId` are `crypto.randomUUID()`s created once inside a transaction (`ids()`); they can't be `set`.
- `requestPersistence()` (`persist.ts`) calls `navigator.storage.persist()` on first run and stores the answer (`true`/`false`, or `null` if unsupported) in `storagePersisted`. `main.tsx` calls it with `settingsRepo.ids()` after the first render; failures are logged and never block play.
- `getActivePack()` (`pack.ts`) is the base `LessonPack` from `@parole/content` with `localWords` merged in: a notebook word replaces the base word with the same id, others are appended. The result can go straight into `buildSession` as its `SessionPack` (`wrote` is stripped). `getHardWords()` is the set of notebook ids with `wrote` filled in; PlayScreen passes it as `buildSession`'s `hard`.
- `localWordsRepo.all/put/remove` (S16) edits notebook words; removing one keeps her attempts. `attemptsRepo.since(ts)` reads the log from a time (time played this week).

**Schema changes.** Add `this.version(N).stores({...})` (repeating every kept store) with an `.upgrade()` if rows need rewriting; never edit version 1. `upgrade.test.ts` checks the real v1 → v2 upgrade and shows the pattern with a test-only v3. Tests use `fake-indexeddb` with a fresh `IDBFactory` per database (`src/data/testing.ts`).

## Audio (S09)

- **Clip ids** (`core/src/clips.ts`): `clip.word(id, 'normal'|'slow'|'syl')`, `clip.letter(l, 'sound'|'name')`, `clip.syllable(s)`, `clip.sentence(id)` (`it/sentence/<id>/normal`), `clip.ui(key)` for `UI_CLIP_KEYS`; `clipsFor(lang)` for other languages. `requiredClips(pack)` lists every id a pack needs, UI phrases included, plus every open syllable (consonant + plain vowel, core `openSyllables`, skipping the language's `noOpenSyllables`, Italian `q`) when the pack has a `language`.
- **Manifest** (`audioManifestSchema` in `content`): `{ version, clips: { [id]: { file, durationMs, sha256, source: tts|human|placeholder, voice?, review: pending|ok|flagged, note?, genHash?, variants?: [same fields] } } }`, stored at `packages/audio-assets/manifest.json`. The entry itself is the primary voice; `variants` are the alt voices (S18). `version` goes up only when a file or hash changes (it gates the first-run download), not on review decisions. A unit test fails if the manifest misses a required id or a file's hash is wrong; `pnpm audio:check` (in `pnpm check`) fails if a clip needed at or before the `doubles` stage is missing or a placeholder, and only warns for later stages.
- **Generation** (S18, `tools/audio`, `pnpm audio:generate`): every `requiredClips` id → SSML (`clip-ssml.ts`: word normal / slow 70% / syllables with 400 ms breaks, letter sounds as IPA at 50% with a length mark on holdable sounds, letter names as spelled, sentences and UI phrases from `phrases.ts`), overridable per id in `packages/content/data/<lang>/pronunciation.json` (`{ ipa }` or `{ ssml }`). Files: `clips/<id>.mp3` (primary voice), `clips/<id>.<voice>.mp3` (alt voice, e.g. `normal.isabella.mp3`). Alt voices (`config.json` `altVoices`) are made for `altVoiceKinds` (word, sentence); word `slow`/`syl` stay primary only (teaching aids, like hints). A clip whose `genHash` (SSML + voice + vendor settings + `GEN_VERSION`) is unchanged is skipped; a regenerated clip goes back to `pending`. `human/<id>.mp3` wins over TTS for the primary voice (`source: human`, review `ok`). Retries 429/5xx, saves the manifest every 25 files, deletes files nothing points at. Azure pads clips to ~1.9 s: `mstts:silence` (50/100 ms) trims single words; phrases ignore it, so `mp3.ts` also cuts trailing frames below `global_gain` 145 (keeping 5 frames). Durations come from `mp3.ts` (frame headers; no ffmpeg).
- **Review** (`pnpm audio:review`): a `node:http` server on 127.0.0.1:4310 listing every recording (filters: status, kind, voice; keys: Space play, A approve and go on, F flag with a note, U back to pending). Decisions are written to the manifest at once; commit it afterwards.
- **Human recordings** (optional): [recording-guide.md](recording-guide.md), `pnpm audio:checklist`, `pnpm audio:import <folder>` (ffmpeg: trim, loudnorm, mono 48 kbps).
- **Build**: a small Vite plugin in `apps/child/vite.config.ts` copies the manifest and `clips/` to `audio/` (and serves them in dev). The manifest is precached by the service worker; clip files are served `CacheFirst` from `parole-audio-v1` (with range requests).
- **Letter-sound speed** (core `speed.ts`): letter sounds have 3 clips, `sound` (75%), `sound-mid` (88%), `sound-fast` (100%). `letterSoundSpeed(progress, letter)` picks one from the letter-sound game's item `sound:<letter>` (2 right → mid, 4 → fast, a recent error → 75%); PlayScreen maps every clip id through `adaptClipId` with her progress at session start. The runner passes `{ slow: true }` for 🐢 and hints, which keeps 75%.
- **Player** (`apps/child/src/audio/player.ts`): `player.play(id)` → `'played' | 'missing' | 'stopped' | 'blocked'`, `playSequence(ids, gapMs)`, `stop()`, `nextVoice()`. PlayScreen calls `nextVoice()` at every session start, so words and sentences alternate voices per session (`pickRecording`: turn 0 = primary, then each variant; flagged variants are skipped). UI, hints, praise, letter sounds and slow/syl words have no variants, so they never change voice. A pool of 3 `HTMLAudioElement`s; a new clip stops the current one (`'stopped'`). Not in the manifest, or a load error → `'missing'`: `missingClipsRepo.record(id)` plus a `clip-missing` window event (`detail.clipId`) so the UI shows the word. `'blocked'` = the browser refused to play before a tap (not logged).
- **First-run download** (`preload.ts`): after the ids and persistence on startup, if online and `settings.audioPreloaded.version` ≠ manifest version, fetch each distinct clip file (variants included) not yet cached into `parole-audio-v1`, 20 at a time; `PreloadBar` shows "Preparo i suoni… N%". Only a complete run sets `audioPreloaded`.
- **No speech synthesis**: `src/audio/no-speech.test.ts` fails if `speechSynthesis` appears anywhere in `apps/child/src`.

## Games and the session runner (S10)

- **Contract** (`apps/child/src/games/types.ts`): `ChildGame<R>` extends core's `GameDef` (`id`, `eligible`, `allowsPreview`) with `track`, `skill`, `minStage`, `titleKey`, `subtitleKey`, `icon`, a pure `buildRound(word, { pack, rng })` and a `View`. Every `Round` carries `itemId`, `correctId`, `clipIds { prompt, slow }`, `hintKey`, `revealText` and optional `pair`. The View gets `{ round, onAnswer(choiceId) → 'correct'|'retry', playClip }`.
- **Registry** (`games/registry.ts`): `GAMES`, `TRACKS` (home order), `findGame`, `gamesForTrack(track, position, pack)` (hides games not open at her step: `stageOpen`, S20). The demo game (`games/_demo/`) is only in dev and `--mode test` builds; `pnpm e2e` builds with `--mode test`.
- **Runner** (`session/PlayScreen.tsx` loads pack, progress and settings and calls `buildSession`; `session/SessionRunner.tsx` plays it): progress dots, "Ascolta"/"Piano" buttons for `clipIds` (the prompt also plays at round start; a `'missing'` clip shows the word), the View inside a `<fieldset>` that is disabled once the round is won. Correct → star pop, `<ColoredWord>` reveal, clip, next round after 1.8 s. Wrong → the game shakes the choice, the runner shows `hintKey` (then "Riprova, piano.") and plays the slow clip. The attempt is written at the **first** answer (`correctFirstTry`, `wrongChoice`, `responseMs` from round start) and the runner waits for the write before moving on. A first-try miss bumps the streak: `adjustAfterMiss` may swap the next round for an easy word, and at 3 the runner offers "Facciamo una pausa?". ⏸ (or the page hidden) pauses (S22e): audio stops (`stopAudio`), an "In pausa" screen with one ▶️, a win's move to the next round waits for it, and pause or calm-corner time is taken out of `responseMs`. End screen: "Bravissima!", stars earned (from progress), 🫙🎁 when a jar filled, "Ancora!" / "Menu"; `sessionWentBadly` (core) is saved as `lastSessionStruggled` for the next session's mix.
- **How to play and guessing** (S22f): every game starts with a demo the first time and after 7+ days without it (core `needsDemo`); ❓ in the top bar replays it any time (the round keeps its tries; the time away is a break). `games/demo/Demo.tsx` renders the game's own `View` with a round of `demoItem` (not in her session) and a 👆 hand that clicks the game's `demoTaps(round)` (CSS selectors, `games/demo/taps.ts`) one by one, then a glowing ▶️ (`data-howto-go`); a game's own `HowTo` (Batti le sillabe) replaces it; a game with `lesson: true` (Dura o dolce?) teaches with it, and when it isn't due opens the session with 📖 review / ▶️ play. The runner records each finished round's tries and **wrong** taps while the prompt was still playing (`promptOn`); core `guessStep` (3 of the last 4 rounds with 2+ tries, or 2 early wrong taps, since the last demo) replays the demo once, then cuts the plan after an easy known word, calls `onRest` (setting `rested`: closed today, one level easier after until a session that isn't weak) and the end screen offers `nextGame` (core `nextGame` via `session/availability.ts`, spoken `ui/ora-<game>`). A clip sequence with `follow: true` is played clip by clip (`games/demo/play.ts` `playRef`) and the View gets `saying` (the index being said). `ChildGame.opensAfter` keeps a game off home until another has had good sessions (setting `gamesOpened` keeps it open after).
- **Meet round** (`session/MeetRound.tsx`): emoji, the word (tap: normal, then slow) and its syllables (tap: `clip.syllable`), "Ho capito! ⭐". Recorded as `gameId`/`skill`/`role` = `meet`.
- **Calm corner** (`calm/Calm.tsx`): in 4 s, out 6 s, 3 times, with `ui/inspira`, `ui/espira`, `ui/bravissima-calma`. Route `#/calm` from home; an overlay from the 🌬️ button inside a session (the session keeps its place).
- `pnpm deps` fails if anything under `src/games/` imports `src/data` or `src/audio`.

### Adding a game

1. Add its id to `GameId` (and a `SkillId` if new) in `core/src/types.ts`.
2. Create `apps/child/src/games/<id>/` with `round.ts` (pure `eligible` + `buildRound`), `View.tsx` and `index.ts` exporting a `ChildGame` (see `quale-parola/`). `games/shared.ts` has `isWord` (narrow core's `PackWord` to the full `Word`), `italianPack` (for `eligible`, which only gets the words) and `useShake`. The `ChildGame` sets: `eligible` (which words fit), `allowsPreview` (true only for easy listening/picture games), `track`, `skill`, `minStage` (the first stage whose letters it needs), `icon`; `byEar: true` for a listening game that never needs reading (S22g: it is ready at any step and plays the class's words, `minStage` then only says where its first words come from).
3. Write `buildRound` as a pure function of the word, pack and `rng` (no `Math.random`, no storage); fill `clipIds`, `hintKey` (+ `hintParams` for `{name}` placeholders, + `hintClipIds` to play several clips in order after the first miss), `revealText`, and `pair` for letter-confusion games. Optional: `winClipIds` (played in order after a right answer, in place of the prompt), `autoPlay: false` (the prompt would give the answer away), `revealNote` (a plain line under the reveal). Any clip field (`clipIds.prompt`/`slow`, items of `hintClipIds`/`winClipIds`) can be a sequence `{ ids, gapMs }` instead of one id: the runner plays it with the player's `playSequence` (a newer clip cuts it short), e.g. Il robot parla's sounds 350 ms apart. After 2 misses the runner swaps in an easy known item, limited to the game's `eligible` ids (`adjustAfterMiss`'s `candidates`); `buildRound` should still cope with an ineligible word.
   - **Games that don't play words** (e.g. `bdpq`): set `itemsFrom: 'custom'`, make `eligible` return the game's own items (core `CustomItem`s: `{ id, stage: null, source: 'base', kind }`), add `findItem(id, pack)`, and optionally `sessionLength`. Core's `buildCustomSession` then plans sure wins first and last, weighted `current` rounds in between, alternating `kind`s, and no meet/preview rounds. Item ids land in `progress.words` like words, so keep them distinct from word ids (`see:b`). Custom items may carry a curriculum `stage` (Leggi e trova's sentences): `buildSession` drops those she hasn't reached (core `reachedItems`); `stage: null` items always play. With `allowsPreview: true` (Il suono della lettera), at most one item of the next stages is previewed per session (`addCustomPreview`: how often follows the mix, nearest stage first, a `meet` round first if she hasn't met it, never adjacent to its preview); such games must provide `meetCard(item, pack)` (word games get `wordMeetCard`). A game whose round has a "Fatto" step (Separa le parole) reports one `onAnswer` with what she built (her sentence with spaces), so the attempt's `wrongChoice` keeps her answer.
4. Write the `View`: call `onAnswer(choiceId)` and shake the choice on `'retry'` (multi-tap games call it once, when the answer is complete, e.g. `"ma-no"`; `<Slots>`/`<Tiles>` from `ui`). No timers, no red, no ✗. Tap targets ≥ 56 px, an accessible name on every choice. A game that can't be played by tapping (Scrivi col dito's tracing, S26) gives keyboard and screen-reader users `onSkip` (the round ends unscored) and its own `HowTo`.
5. Add its strings (`games.<id>.title`, `.subtitle`, prompts, hints) to `src/i18n/it.json`. New spoken phrases go in `UI_CLIP_KEYS` and their text in `tools/audio/src/phrases.ts`, then `pnpm audio:generate`.
6. Give it `demoTaps(round)` (what the demo's hand taps to play the round right, `games/demo/taps.ts` helpers), or its own `HowTo`; `games/demo/Demo.test.tsx` plays every game's demo to a win. Register it in `GAMES` and put it in `OPENING_ORDER` (S22g, easy to hard) in `games/registry.ts`, and add an `ora-<id>` phrase.
7. Tests: a unit test for `buildRound` (same seed → same round, correct choice present) and `e2e/games/<id>.spec.ts` that plays it in airplane mode with `startOffline` + `playSession` from `e2e/helpers.ts`: the first round is answered wrong, then `expectNoRed`. Test builds put the right answer in the game stage's `data-answer`.

## Word album and local parent area (S16)

- **Album** (`#/album`, `src/album/`): `albumStickers(progress, pack.words, seenBefore)` makes one sticker per **pack word** in `progress.words` (custom ids like `see:b`, `build:ma` and sentence ids like `s001` are skipped because only pack words are looked up), oldest first. States: `met` (no scored attempt yet, pale), `learning`, `mastered` (strict mastery with production, S21: gold border). "Nuovo!" = not in setting `album`, which is rewritten on each visit. Tap plays `clip.word(id)`. No numbers, no mistakes.
- **Gate** (`#/parent`, `parent-local/Gate.tsx`): hold 3 s (pointer or Enter/Space), then "What is seven plus five?" in English words; a wrong answer gives a new sum. No PIN. Leaving the page locks it again.
- **Parent view** (`parent-local/ParentView.tsx`, English via `tp()` and `i18n/en.json`; tips in `i18n/tips.en.json`): class stage (`position`, `setBy: 'parent'`), progress (`stats.ts`: first-try accuracy per skill, trickiest pack words, letter pairs, new words this ISO week, time played estimated from answer gaps ≤ 5 min), practice mix (`mix.ts`: 3 linked sliders that sum to 100, presets Ripasso 70/30/0, Bilanciato 50/30/20, Avanti! 40/25/35; saved as fractions), notebook words (`notebook.ts` + `syllables.ts` for a first syllable guess), device (persistence, answers stored, top 10 missing clips, `VITE_APP_VERSION` from `vite.config.ts`), and the prototype's calm tips.
- **Test hook**: test builds (`--mode test`) expose `window.__parole.plan(gameId, seed)` (`session/testHooks.ts`), which plans a session like PlayScreen without playing it; `e2e/parent.spec.ts` uses it.

## Letter case and parent testing (S18 fixes)

- **Letter case**: setting `letterCase` (`upper` by default: Italian grade 1 reads capitals). `App` sets `data-case` on `<html>` on every screen change; `app.css` uppercases every child screen (`main:not(.parent)`, form controls need `text-transform: inherit`). CSS only: ids, answers, clips and `aria-label`s are unchanged. b d p q keeps lower case (its letters and its reveal). The parent "Letters" card switches it.
- **Test mode**: setting `testMode`. PlayScreen then folds attempts into an in-memory progress (the session still adapts) and stores nothing; `lastSessionStruggled` isn't written; home shows a "Prova" badge. **Clear practice history** (`data/clearHistory.ts`, S19b) asks what to clear (last hour, today, everything; each shows its count), then asks again. `clearSince(ts)` deletes the attempts at or after `ts`, resets `lastSessionStruggled`, `checkWait` and `homeBars` (plus `album` and `unlocked` for everything) and rebuilds the snapshot from what is left, all in one transaction. The deleted rows and the old settings go to one backup row (settings key `clearBackup`, replaced by the next clear); `undo()` puts them back and keeps answers played since. Stage, mix and notebook words are never touched.

## Progression: learn → play → check → move on (S18b)

Rules live in `core/src/progression.ts` (plus `masteredShare`, `growPreview`, `meetNewCurrent` in `session.ts`), each with a unit test.

| Phase | Rule |
|---|---|
| Her step | Setting `unlocked` (a stage id) holds the step she reached by passing checks. Sessions and home use `playPosition(pack, position, unlocked)`: the later of the two. The class stage (`position`) is a **floor**. Parents see her step in the Class stage card and can set it back (clears `unlocked` and `checkWait`). |
| Learn | `buildSession({ meetNew: true })` (PlayScreen turns it on): an unmet current item gets a meet round right before its first round, at most `MAX_NEW_MEETS` (2) per session, never right after a preview/meet, never before round 1. Word games: every base word; custom games: only `allowsPreview` games (they have `meetCard`). |
| Play | Per-item level, `itemLevel`: 1 new → 2 at 2 right → 3 at 4 right (same thresholds as `speed.ts`); a recent miss drops one level. The runner passes `level` in `RoundContext` and, from `LOWER_CASE_LEVEL` (3), sets `data-round-case="lower"` on `main.session` (CSS undoes the capitals for that round). Levels are fixed for the session, like the letter-sound speed. From 60% of the step mastered, `growPreview` moves a quarter of the current share to preview. |
| Check ("Sfida") | `checkReady`: ≥ 80% of the game's items at her step mastered (strict, successes from any game: S21) (≥ 3 items) and a next stage exists. PlayScreen then plans `buildCheck` (5 rounds, role `check`, a mastered sure win first, every item before repeats). The runner shows a badge and the result at the end. |
| Move on | `checkPassed`: ≤ 1 first-try miss → `unlocked` = next stage (all games). Not passed → `checkWait[gameId] = stage`: that game offers the check again after one normal session (`saveSessionEnd`). Test mode saves neither. |

What a level changes per game (`RoundContext.level`, default 1): Il suono della lettera 3 → 4 letters (L3); Il robot parla 3 → 4 pictures (L3); Quale parola + a third picture, same first letter when possible (L3, the hint still names the pair); Che lettera + a third letter of the same kind taught by the word's stage (L3; choices are lower-case text, CSS shows capitals); Fai rima 2 → 3 wrong pictures (L3); Dettato 2 → 3 extra letters (from L2). Every game except b d p q shows level-3 items in lower case when capitals are the default. Parent Progress card: average level per played game (`levelRows`).

## Units and her class's order (S20)

The curriculum is a set of **units** (`content/data/it/units.json`: id, Italian label, block, letters/patterns = stage keys, `requires`, `defaultOrder`) with prerequisite edges. `curriculum.json` keeps the 12 default stages as a stage → units mapping; `loadCurriculum` fills each stage's `letters`/`patterns` from its units, and the pack carries `units` (each with its default `stage`). Rules live in `core/src/units.ts` (graph only, no content) with a unit test each:

| Rule | Where |
|---|---|
| Ticking a unit ticks its prerequisites; unticking unticks its dependants; the vowels stay ticked; ⭐ (newest) ⊆ taught, none → the last taught unit | `withPrerequisites`, `withoutDependants`, `normaliseSchool`; app `parent-local/classUnits.ts` |
| Her class's **steps**: taught units (not newest) grouped by default stage, then the newest as one step, then untaught units by default stage. A whole default stage keeps its id; a partial group is `p+l` | `classSteps`, `classStepId` |
| The default order changes nothing: `taughtFromStage(stage)` gives back the 12 stages, ids included (golden test `content/src/units.test.ts`: same pack, pools and seeded sessions for every stage) | `taughtFromStage` |
| Readable = every unit it needs is taught; next units = default order, prerequisites first | `readableWith`, `nextUnits`, content `computeUnits` |
| A game opens when every unit of the stages before its `minStage` is reached and one unit of `minStage` is (on the default order: "her stage ≥ `minStage`") | `stageOpen`; app `registry.stageReached(minStage, position, pack)`, `firstOpenStep` (test mode) |
| The graph is acyclic, prerequisites never come later in the default order, the default order walks the stages in order, every unit is in one stage | `checkGraph`; content `validatePack`, `validateCurriculumFiles` (`pnpm content:check`) |

Content's `classPack(pack, school)` turns the steps into the pack's `curriculum` (labels, keys) and restages every word and sentence on them, so core's pools, checks, `playPosition`, the games' own stage logic and the home bars run unchanged on her class's order. `GameDef.eligible(items, pack)` gets that pack, so custom games (letters, syllables, sentences) stage their items on her steps (no more static `italianPack` there).

Data: setting `schoolUnits` (`SchoolRecord`: taught, newest, setBy, ts). Until the parents tick a unit, `getSchool` derives it from the old `position` setting (`taughtFromStage`), so a phone keeps its class stage. `getActivePack` returns the class pack; `classPosition(pack, school)` is the step of the ⭐ units. Stage keys gained `cia`…`giu` (CI/GI + vowel) and `inverse` (a consonant closing a syllable: al-be-ro, den-te) next to `cluster` (consonant + R/L, S + consonant); all stored word stages stayed the same. Accento, apostrofo and "frasi brevi" are tickable units that no word needs yet (decided with the parents, S20). `content:review` lists units with fewer than 3 words.

### Progress towards the next level (S19 fixes)
- Core `stepProgress(progress, items)`: mastered items of a game's step against `needed` (≥ 80%, the `checkReady` rule); undefined below `CHECK_MIN_ITEMS`.
- Child `screens/levelProgress.ts`: `levelInfo` (per playable game, the next step and the games that open there) is shared by home and the parent "📈 Next level" card. Her home bars go through `homeBars`, which keeps the best value per game and step in the setting `homeBars`, so a bar never moves backwards for her (mastery can drop after a miss; parents see the real count). Clearing the practice history resets it.
- Test mode: home lists every game; `loadSession` plays a game she hasn't reached at the first step where it opens (`firstOpenStep`).

## Mastery and review (S21)

Rules agreed with the parents on 2026-12-17 (research report rules 5, 6, 7, 9). All numbers are starting values in one place (`core/src/mastery.ts`, `review.ts`), not validated for her: tune them from the log.

| Rule | What it means in code |
|---|---|
| Counted answer | A scored answer that is not a meet, not "remembered" (S18c) and not a graced preview miss. Unprompted = `correctFirstTry` (a hint only comes after a miss). |
| Days | `dayNumber(ts, timeZone)`: calendar days in the family's time zone (the device's by default; tests pass `Europe/Rome`). 20:00 and 08:00 next morning are 2 days. |
| Strict mastery | `isMasteredStrict(progress, id)`: right on **3 separate days**, one of them **≥ 2 days** after the previous success day, the **last 3** counted answers right and **≥ 90%** of the last 10. Folded per item (`successDays`, `gapSuccess`, `lastResults`…). |
| Production | `PRODUCTION_GAMES` = Dettato, Costruisci la parola, Il treno (build rounds only, `build:` items); S25/S26 add Scatole and Scrivi col dito. Words and built syllables need production successes (`prodDays`, `gapProd`); letters, read syllables and sentences count any game until they have a production game (`needsProduction`). |
| Uses | Album gold (`stickerState`, production), Solid (`isSolid` = strict + not slow), Sfida and its bars (`checkReady`/`stepProgress`/`masteredShare`: strict with successes from **any** game, `mode: 'any'`). Sure wins and the easy item after misses keep `isMastered` (2 right, no recent miss). `itemLevel` is unchanged: levels are about how hard rounds are. |
| Units | `masteredUnits(progress, unitItems)`: ≥ 80% of a unit's **sample** strictly mastered (S22b: letters + her 12 most-practised words, see "Word bank"), ≥ 3 items. Content `unitItems(pack, words, order?)` gives each unit its letters' `sound:` items and the words whose newest unit it is (pass her class's order to follow it). |
| Boxes | `BOX_DAYS` = 0 (again this session), 1, 3, 7, 14, 30 days. A right answer on or after the due day moves up one box; right before it is due changes nothing; a miss drops one box (min 0) and restarts the gap that day. Fields `box`, `boxDay` on `WordProgress`. |
| Review share | `buildSession` fills the review share with **due** earlier items first (`dueItems`: most overdue relative to the box's gap, then lower box), then by need from `reviewWords`. `SessionInput.now`/`timeZone`. Custom-item games have no review share: their items keep following need (staleness). |
| Slow but right | `slowItems`: the last 3 answers right, but the item's median time in a skill (last 5 per skill) > **1.5×** the median of her strictly mastered items (any game) of the same length (letters after any `kind:` prefix) in that skill, with ≥ 3 such peers. Stored as `Progress.slow`; such items are never solid, stay in `reviewWords`, and the parent card lists them as "Right, still taking time" (S24 wording). `PROGRESS_SHAPE` = 3. |

Simulated learners (`core/src/simulate.test.ts`, 30 days, Dettato + Quale parola daily): a steady learner (60% → 97%) masters her first unit in a median of 10 days (6–18 over 20 seeds), never before day 3; one perfect day is never mastery; a stalled learner (50%) never masters it and her old words come back every 1–3 days after the class moves on; one who mixes up M and N gets more rounds on those words and they are never called mastered.

## Frontiers and pace (S22)

Rules agreed with the parents on 2026-12-17 (research report rules 4, 8, 12, 13, 17, 18). Numbers are starting values in `core/src/plan.ts` and `pace.ts`. Position comes from school, pace from her.

| Rule | What it means in code |
|---|---|
| School frontier | The units the parents ticked (`schoolUnits`), plus **assumed** units when the ticks are 14+ days old: one per 14 days, at most 2, next in default order with prerequisites met (`driftSchool`; never for a class no parent set). App: `getClassSchool()` → `record` (ticks), `school` (with assumed), `assumed`. Pools, steps and games follow `school`. |
| Her frontier | `masteredUnits` over content `unitItems(pack, words, classOrder)` (S21). |
| Gap | `frontiers(...)`: ticked units she hasn't mastered, oldest first. Units with < 3 items (`unmeasured`, e.g. M with "amo" only) and assumed units never count. |
| Grow (gap ≤ 1) | The usual mix. Preview only from the next **2 units** after the school frontier (`nextUnits`), so digrammi wait for hard C/G and doppie come last. `SessionFocus.previewOk(id)` checks every unit the item needs (content `itemUnitsOf`) is taught or one of those 2. |
| Consolidate (gap ≥ 2) | No preview. Word games: the current share is the **oldest** gap unit's words plus notebook words (a game with none of them keeps its usual current words). Custom games: those items weigh ×2 (`FOCUS_BOOST`). Gap > 3 for 14 days (`wideGapSince` setting, `trackWideGap`): a neutral note in the parent card. |
| Pace | A session = one game's attempts < 10 min apart (`splitSessions`). **Slow** if her last 2 sessions are each < 80% first try, or ≥ half of the items first met in her last 5 sessions were missed at their next session (≥ 2 items), or her times on mastered items in the last 2 sessions are > 1.3× her earlier median for the same skill. **Fast** if her last 4 sessions are each ≥ 95% and review in them ≥ 90%. Slow wins. |
| New items | Meets of never-met items (preview and `meetNewCurrent` together): 1 slow, 2 normal, 3 fast (`NEW_ITEMS`). Slow also halves the preview share (as `effectiveMix`) and plays rounds one level easier (`SessionRunner` `easier`). |
| Sfida | ~~Offered only at gap 0~~ (S22d: no longer gated by the gap, see below); at most **1 step** past the class (`canMoveOn`); `playPosition(…, MAX_STEPS_AHEAD)` caps an older `unlocked`. |
| Confidence rules | Unchanged and still win: sure wins first and last, never 2 previews in a row, easy item after 2 misses. |

App: `data/plan.ts` `getLearningPlan(pack, progress)` (attempts of the last 30 days for pace) is called by `PlayScreen` (passes `focus: plan.session` to `buildSession`, logs a `plan` event), the home bars and the parent area ("🧭 Her frontier and the class", `FrontierCard`: taught / assumed / solid / gap / unmeasured, the plan and pace in plain words, the "Which letter this week?" prompt after 14 days). The child's screens don't change.

Simulated learners through the plan (`simulate.test.ts`): a stalled one whose class moves 2 units ahead gets consolidation on the oldest unit, no preview and at most 1 new item a session; a steady one grows with preview from the next 2 units only.

## Each game its own pace (S22d)

Rules agreed with the user on 2026-12-18 ([session file](sessions/S22d-game-pace.md)); numbers in `core/src/ladder.ts`.

| Rule | What it means in code |
|---|---|
| Own step | `gameSteps` setting: `{ [gameId]: { stageId, since } }`, written when that game's Sfida is passed (`saveSessionEnd`). `gamePosition` = later of class step, legacy `unlocked`, own step, ≤ 1 past the class. App: `getPositions()` → `play` (furthest: which games are open), `game(id)`, `since(id)` (`stepSince`: own `since`, else the class's `ts`). Registry `stepForGame` lifts a game opened by another game's Sfida to its first open step. |
| Ladder | `gameLadder(sessions, gameId, since, stepItems, progress)`: sessions from `splitSessions` (data `getLearningPlan` → `sessions`, last 30 days), only that game's, not Sfida sessions, ≥ 3 scored. Good ≥ 80%, great ≥ 95%. `sessionsOk` = 5 good or 4 great in a row; `ready` = `sessionsOk` + ≥ 80% of items secure (`isMastered`) + not paused. |
| Bar | `Ladder.bar`: good/5 (or great run/4), capped at 0.9 until items are secure. `homeBars` keeps the best per game **and its step**. |
| Pause | `gamePaused`: last 2 sessions each < 60%. PlayScreen: `newItems: 0`, `slow: true`, `easier`; logged in the `plan` event (`paused`). |
| Harder review | `roundLevel(progress, id, { role, behind, easier })`: review/current rounds of an earlier step (`stepsBehind`, notebook words count 0) with no recent miss: +1 level per step, cap 3, then `easier` −1. SessionRunner gets `behind` from PlayScreen. |
| Review pool | `buildSession`: earlier words she has played join the review pool even if never missed (drawn by `itemNeed`, so staleness brings back the longest unseen). |

Strict mastery (S21) still decides album gold, Solid, units, the gap and consolidation.

Since S22g a passed Sfida no longer moves a step: it moves the game's level (below). `gameSteps` and `unlocked` are only read to start her own step and as "level 2" for a game that had moved.

## Verifica and games one at a time (S22g)

Rules agreed with the user on 2026-12-19 ([session file](sessions/S22g-verifica-one-game.md)); numbers in `core/src/verifica.ts` and `core/src/opening.ts`.

| Rule | What it means in code |
|---|---|
| Her own step | Setting `myStep: { units, since, setBy }`: the units she has shown, so it survives re-ticking (the class pack restages). `stepOfUnits(pack, units)` = the furthest step whose units and every earlier step's are in it. First read (`getMyStep`) starts it where she played before (old class floor + `unlocked` + `gameSteps`). `getPositions()` → `mine` = `play`; `game(g)` = `mine` for reading games, the later of `mine` and the class's for `byEar` games; `since(g)` = later of the game's level `since` and that position's `ts`; `level(id)`. |
| Verifica | `verifica/verifica.ts`: items are Il suono della lettera's letters and Dettato's words; `planVerifica` → core `verificaPool` (learned = answered once, her step first, never past it) + `buildVerifica` (10 learned, repeats when fewer, 2 next-step ones spread out, letters first). Rounds are `DettatoRound`s (a letter round has 1 slot). Attempts: `gameId: 'verifica'`, role `verifica` (next-step ones `preview`), `tries: 1`. `VerificaScreen` answers `'correct'` to every `onAnswer` (no retry, no red), plays `ok-avanti`, and at the end offers a sticker (`addPrize`: no jar counted). |
| Pass | `scoreVerifica`: ≥ 8 of 10 learned rounds right, all 10 answered. `saveVerificaEnd` → `unitsAfterPass` (the next step's units; no cap at the class). Results are computed from the log (`verificaResults`), never stored. Sessions of `verifica` are left out of her pace (`sessionPace`). |
| Suggested | Home (`App.loadHomeData`): not test mode, she has answered something, and `verificaDue` (never, or 7+ days since the last). |
| Pace line | `parent-local/pace.ts`: steps between the class and her (sorted curriculum), `stepsPerWeek` (passes in 28 days ÷ 4, after 2 passes), `weeksApart`. In the UnitsCard and the 🎯 Verifica card. |
| One at a time | Setting `openGames` (order opened). `session/availability.ts` `openNow`: first read keeps games with a good session (`initialOpen`), then core `gameToOpen`: once the newest has 2 good sessions, the first game of `OPENING_ORDER` not open and `ready` (`gameReady`: `byEar`, or `minStage` reached at her own step). A newly opened game is dropped from `howToSeen`, so its demo plays. Everything not open is `locked` (the demo game never). Test mode shows every game. |
| Sfida = level | Setting `gameLevels: { [id]: { level, since } }`; `gameLevel` (legacy `gameSteps` → 2). PlayScreen offers the Sfida while level < 3 (`checkWait` keys are `stage@level`, `checkKey`); a pass → `levelAfterSfida`. `roundLevel(…, { floor })` raises every round but meets and previews to the game's level. `levelInfo` rows carry `level` and `key` (home bars restart per level). Listening games never hide the picture in a Sfida (it would need reading). |
| La prima vocale | `games/prima-vocale/`: custom items `first:<word id>` (stage null: always open, and they don't count as reading the word), picture words starting with a plain vowel (not `notLetterSoundStarts`); 2 / 3 / 5 vowels by level; prompt = `quale-vocale` + the word, win = the vowel's sound + the word. No ladder (its items have no step), so no bar or Sfida. |
| Batti at the vowels | `byEar`: no written word in a round (`hintShow` is the picture, `hideReveal`: only ⭐ after a win; the claps show the syllables). |

## Learning or memorising? (S26d)
She likes to memorise a few answers and stick with them, so a high score on a small repeated pool is not learning. Core `memorising.ts` spots it and the Verifica checks it; the rules table is in [S26d](sessions/S26d-learning-or-memorising.md).
- **Memorised game** (`memorisedGame`): the game's last 4 counted sessions (14 days) ≥ 90% right first try with ≥ 2 answers per distinct item. It brings the Verifica forward (`verificaDue(last, now, memorising, firstTs)`: 3 days, 1 while memorising; the first one 3 days after her first answer).
- **Home's rules** (setting `homeRules`, on by default; parents' switch in 🔍 Learning or memorising?): a due Verifica is the only thing to play (`HomeData.verificaOnly`); before her first session of the day only `gameTurn`'s game shows (least played in 7 days, ties longest ago). `App.loadHomeData` works out the shown games the way `Home` does (tracks × `gamesForTrack`, minus closed ones).
- **The Verifica steers practice**: `verificaHard` (her last Verifica's misses) joins the notebook's hard words in `PlayScreen`; `verificaSteer` (app) + core `verificaOrder` put those misses first in the next Verifica, then the memorised games' items.
- **Variety**: `PlayScreen` passes `recentItems` (this game's last 2 sessions) as `SessionFocus.recent`; `buildSession` and `buildCustomSession` multiply need by `varietyFactor` (0.2), except hard words and focus or boosted items, and pick mastered sure wins not just played first.
- **Parents**: `MemoCard` (memorised games with answers/items/%, `rightInGamesMissedInTest`, `sessionsPerGame` for each open game, days to the next Verifica).

## Word bank (S22b)

Rules agreed with the parents on 2026-12-17/18. The pack grows from 149 hand-made words to about 1,000: `data/it/words.json` (hand-made, untouched, ids stable) + `data/it/words-bank.json` (generated, every word tagged `bank`, `reviewed: false`), merged by `loadLanguage` in that order.

| Rule | What it means in code |
|---|---|
| Import | `pnpm words:import` (`tools/wordbank`, Node only): candidates (`it/candidates.txt`) → filters (`filters.ts`, see [wordbank-sources.md](wordbank-sources.md)) → stage (`computeStage`) and unit (newest of `computeUnits`) → syllables (`syllabify`, or `it/syllables.txt`) → picture (`it/pictures.txt`, an emoji used once) → `words-bank.json` and the report `docs/review/word-bank-import-it.md` (per unit, splits to settle, next batch, left out). Re-runnable: same inputs, same file. |
| Syllables | Content `syllabify(text)`: single consonant to the next vowel, doubles split, S + consonants and consonant + L/R (not TL/DL) start a syllable, CH GH GN QU and the I of CIA/GIO/SCIA/GLIA stay with the consonant, I/U next to A/E/O one syllable, A/E/O apart, I/U between vowels starts the next syllable. `certain: false` where stress decides (I/U + vowel at the end after a consonant, A/E/O + U in the middle, a group after two consonants, a lone H). It agrees with all 149 hand-made words but "ciao". |
| Batch | `MAX_PER_UNIT` = 45 new words per unit in batch 1 (pictures first, then shorter words); the rest are "Next batch" in the report. |
| Review | `pnpm content:review` writes `docs/review/word-bank-it.md` (hand-made words only, the teacher sheet) and one skim list per unit in `docs/review/bank-it/` (word, syllables, picture, `rare`, a tick box). `content:check` fails if either is stale and prints words per unit and per kind of game. Removing a word = one line in `tools/wordbank/it/deny.txt`, then `pnpm words:import`. |
| Pictures | Most bank words have `emoji: ""`. Picture games keep filtering on a picture; Dettato and Costruisci la parola take every word and show 👂 (`NO_PICTURE`) when there is none (`pictureShown: false`). `games/picture.test.ts` proves no picture game gets a picture-less word. |
| Unit mastery | Core `unitSample(progress, ids)`: the unit's non-word items (letters) + the `UNIT_SAMPLE` = 12 words she has practised most (scored answers); when she has practised fewer, unpractised words fill the sample as "not yet". `masteredUnits` = ≥ 80% of the sample strictly mastered, sample ≥ 3. Words beyond the sample never block a unit. |
| Sessions | Unchanged: the plan's new-item budget (1/2/3) paces how many bank words she meets. `session/bigBank.test.ts`: 30 all-right Dettato sessions at S T N meet ~80 different words (221 available, 28 before the bank), never more meets than the budget, planning < 500 ms. |
| Audio | 4 files per word (Palmira normal, slow, by syllables + Isabella normal) and a Palmira clip per new syllable; everything downloads on the first run (agreed: up to ~90 MB). |
| e2e | Test builds (`--mode test`) play the hand-made words + one bank word in 20 (`bankSample`, content), and `vite.config.ts` ships only that pack's clips (`requiredClips`), so each test downloads hundreds of files, not thousands. The config imports the workspace packages, hence `--configLoader runner` in the child's scripts. |

## Pictograms (S22c)

Rules agreed with the parents on 2026-12-18: ARASAAC pictograms only where one clearly shows the word, picked by a parent from up to 4 candidates; emoji stay where they are; emoji and pictograms may sit side by side in a round; 300 px PNGs on a light tile in both modes; credit in the parent area and the README. Licence: [wordbank-sources.md](wordbank-sources.md).

| Rule | What it means in code |
|---|---|
| Picking | `pnpm words:pictures` (`tools/wordbank/src/pictures-cli.ts`): words with `emoji: ""` and no decision → ARASAAC search (cached) → `candidates()` (exact keyword or plural, no violence/sex flag, ≤ 4) → PNGs in the git-ignored `.cache/pictograms/` → review page `.cache/review/` (index + `img-N.json` data URLs, published privately for the parents). `apply "<copied line>"` checks each pick was offered (related forms may share one: the parents gave nero/nera/neri/nere one picture), writes `tools/wordbank/it/pictograms.txt` (`word id` / `word -`), copies the PNGs to `packages/picture-assets/it/` and writes `packages/content/data/it/pictograms.json`. |
| Data | `Word.pictogram?: number` (ARASAAC id), merged by `loadLanguage` from `pictograms.json` (the word files don't change). `validatePack`: never both an emoji and a pictogram (a pictogram may serve several words; emoji stay one per word). Content `hasPicture`, `pictureLabel`, `PICTOGRAM_CREDIT`. Core `requiredClips` gives a pictured word its `syl` clip. |
| Games | Rounds carry one picture string (`emoji` fields): the emoji, or `pic:<id>` (`pictureOf(word)` in `games/shared.ts`); `hasPicture` replaces `hasEmoji` in every `eligible`. Views draw it with `picture(value)` (`games/picture.tsx`): text for an emoji, an `<img class="pictogram" alt="">` for a pictogram (decorative, like `aria-hidden` emoji: the word is named by the buttons where it isn't the answer). `Option` (ui) takes an element as its picture. A notebook word with no emoji keeps the base word's pictogram (`mergeWords`). Two choices never show the same picture: Quale parola's pairs and Fai rima's mates skip a partner with the word's own picture, other choices skip a picture already on screen (test in `picture.test.ts`). |
| Offline | Vite copies the used PNGs to `pictures/it/<id>.png` (test builds: the sample's only), out of the precache (`globIgnores`); the first-run download (`audio/preload.ts`, `extra`) puts them in the clip cache, the service worker serves `/pictures/` from it, `pruneStale` drops unused ones. "📱 This device" shows "Pictures ready offline: N of N". e2e `pictograms.spec.ts`. |

## Voicing and mirror confusions (S23)

Rules first drafted on 2026-12-18 and agreed with the parents on 2026-12-20 (real words only, the throat cue as a clip and a picture, the unflag rule, capitals for flipped letters). A sound swap (P/B, T/D, F/V, C/G: the throat vibrates or not) and a mirror swap (b/d, p/q) are different profiles: they are spotted separately, answered differently and never counted together. Thresholds are inferences, kept as constants in `core/src/confusion.ts` and logged in the `plan` event (`mixups`).

| Rule | What it means in code |
|---|---|
| Pair kinds | `language.json` `confusionKinds` (`pairKey` → `voicing` \| `mirror` \| `other`), validated (keys are `pairKey`s of alphabet letters). `confusablePairs` gained P/B, T/D, C/G, so Che lettera and Dettato use them as look-alikes. |
| A swap | `swapOf(attempt)`: a wrong first answer in a round with `pair` that picked the pair's other letter (Che lettera, b d p q) or the other spelling (contrast rounds); or a Dettato spelling that is the word with one letter replaced by its partner. A third letter (level 3) is not a swap. |
| Flag | `confusionFlags(attempts, { taught })`: swaps on ≥ `FLAG_DAYS` (2) different days, both letters taught by her class; cleared when at least `CLEAR_RIGHT` (5) of the last `CLEAR_OF` (6) rounds testing the pair since the flag (contrast rounds, Che lettera, b d p q) were right first try, on ≥ `CLEAR_DAYS` (2) days; the swap days then count from zero again, so it comes back only with swaps on 2 more days. One pass over the log, oldest first. The app reads 60 days of log (`data/confusions.ts`). |
| Voicing | `confusionPlan`: while a letter's item (`sound:x`) isn't secure, it is boosted in custom games (`SessionFocus.boost`, `FOCUS_BOOST`) and no contrast round comes; once both are secure, Quale parola (`playsContrast`) gets contrast rounds: `SessionFocus.contrast` (answer word → pair), `addContrast` puts `floor(length / CONTRAST_EVERY)` (1 per 6 rounds) in middle current/review slots, never side by side, marked `PlannedRound.contrast`. The round (`buildContrastRound`): both words written, no pictures, `pair` recorded; after a miss both words slowly, then `it/ui/gola-vibra` ("Metti la mano sulla gola: vibra?") with 🖐️ (`hintShow`, no sentence on screen). |
| Contrast pairs | `relations.json` `contrasts` (`pair`, two pack word ids one pair-letter apart). Real words only (parents, 2026-12-20): no nonwords, so no new word clips and either side can be the answer. The 14 pairs were found in the bank by machine (same length, one letter of a voicing pair apart, hard C/G only, no doubles): B/P 3, C/G 2, D/T 5, F/V 4; the validator checks each. Test builds keep every contrast word in the bank sample (`samplePack`). |
| Mirror | b d p q always says one anchor word per letter (`shapeAnchors`: b banana, d dado, p pera, q quadro), records its mirror pair, and never plays mirror letters back to back (`GameDef.apart`, core `customRounds`). A flagged mirror pair's letters stay in capitals in every other game (`capitals` → `data-round-case="upper"`, even at level 3 or with the lower-case setting). |
| New letters | `heldItems`: while both letters of any pair with a kind are new (no met item teaches them; `itemLettersOf` = the item's units' letters it spells), the one later in her class's order is held back (`SessionFocus.held`): its unmet items get no meet and no preview; custom games (whose items are the letters themselves) leave them out, word games can still play them (most words hold several letters: keeping them out emptied Fai rima at S-T-N). Chains are intended: with nothing met, T/D holds D, B/D holds B. |
| Parents | "How she is learning": "Sounds she mixes up: B and P (on 3 days)" and "Letters she flips: b and d", with a plain explanation. |

## Fluency, daily dose, every game reads and spells (S24)

Research rules 1, 3, 9 and 19. The parents see how often she practises and whether she is getting quicker; she sees only her stars. Agreed with the parents on 2026-12-20 (Batti le sillabe writes the syllables after the win; praise clips for effort on the end screen).

### Game audit: sounds and letters, both ways

| Game | Letters on screen | Sound → letters (reads) | Builds or spells | Kind (S21) |
|---|---|---|---|---|
| Il suono della lettera | 3 letters | hears a sound, picks the letter | – | recognition |
| La prima vocale | vowels | hears a word, picks its first vowel | – | recognition |
| Che lettera? | 2 letters; the word after the win | first letter of a said word | – | recognition |
| b d p q | 4 letters; the word after the win | first letter | – | recognition |
| Il treno delle sillabe | syllables | read rounds: a written syllable, she picks its sound | build rounds: hears a syllable, hooks the carriage | build = production, read = recognition |
| Costruisci la parola | syllable tiles | – | builds the word she hears | production |
| Dettato magico | letter tiles | – | spells the word she hears | production |
| Una o due? | 2 spellings | picks the right spelling | – | recognition |
| Quale parola? | written words with pictures (contrast rounds: words only) | hears a word, picks it | – | recognition |
| Il robot parla | pictures in the round; the word after the win (Sfida rounds at level ≥ 2: words) | after the win | – | recognition |
| Fai rima | pictures in the round; both words after the win, the shared ending boxed | after the win | – | recognition |
| Batti le sillabe | picture and numbers in the round; **since S24** each syllable written over its 👏 after the win | after the win | – | recognition |
| Leggi e trova | a sentence | reads it, finds the picture | – | recognition |
| Separa le parole | a sentence with no spaces | reads it | puts the spaces back | recognition |
| Scatole dei suoni (S25) | the word's letters, one box each, grouped by syllable | a full syllable is said as it lights up | spells the word she hears, letter by letter | level 1 recognition, level ≥ 2 production |
| Leggo e capisco | a sentence (and a spoken question), or a spoken sentence | reads it and answers, picks the sentence that makes sense, or builds it from its words | level 3 (`scrivi`) | comprehension, production |
| Scrivi col dito (S26) | the capital to trace (its strokes) | – | writes the letter's strokes | level 1 recognition (copying the full path), level ≥ 2 production |
| Dura o dolce? (S26) | the word, its C/G start boxed; or two spellings of the start | reads it, judges hard or soft | picks the spelling of the start (CHI / CI) | recognition |

No game is oral only any more. Nothing is written *during* Batti le sillabe, Fai rima or Il robot parla rounds: the written word would give the answer (the count, the rhyme, the blend) away. Production is Dettato, Costruisci, Il treno's build rounds and Scatole dei suoni (S25) and Scrivi col dito (S26) from level 2.

### Dose and fluency (parents only)

| Rule | What it means in code |
|---|---|
| Days | `parent-local/dose.ts` `doseOf(ts, now)`: days with an answer this week (Monday to today, the device's calendar days via core `dayNumber`) and last week. Aim `DOSE_DAYS_AIM` = 5, `DOSE_MINUTES_MIN`–`MAX` = 10–15. |
| Minutes | Per day, `timePlayedMs` over that day's answers (gaps ≤ 5 min, + 20 s a stretch, as S16), at least 1 min on a day she played; the average is over days she played. |
| Card | "📅 Daily practice": "4 of 5 days this week" (above the aim: "6 days this week", never "6 of 5"), minutes a day, last week, each day's minutes, and "A day off is fine". No streaks, nothing for her. |
| Fluency | `parent-local/fluency.ts` `fluencyRows`: letters (`sound:`, b d p q's `word:`/`hear:`) and Il treno syllables (`build:`/`read:`) she gets right (last 3 answers right), right first-try answers only, no meets. Last `FLUENCY_WINDOW_DAYS` (7) days against everything earlier, ≥ `FLUENCY_MIN_ANSWERS` (2) each side, compared **per item** (a game against itself), the median of a label's item ratios: < 0.85 "Getting quicker", > 1.15 "A bit slower this week", else "Steady". S21's `isSlowButRight` adds "Right, still taking time". |
| Wording (rule 19) | Observations over time, never a label: "dyslexia" appears nowhere in the parent area; "Right, still slow" became "Right, still taking time", "she was guessing" became "she seemed to be guessing"; next to "practice aid, not a diagnosis" the parent area and README say a reading or spelling difficulty can only be diagnosed from the end of classe seconda. |

## Games: Scatole dei suoni (S25)

Rules agreed with the parents on 2026-12-20. Consonants are only ever said as syllables (2026-12-15), so no box says a lone sound.

| Rule | What it means in code |
|---|---|
| Scatole: words | `scatole-suoni/round.ts` `isScatoleWord`: a picture, 2–6 letters, simply decodable (core `isSimplyDecodable`), syllables that spell it. `minStage` `m-p-l`, track `parole`, skill `segmenting`, no preview. |
| Scatole: boxes | One box per letter, grouped by syllable (`Box.syllable`); she fills them in order from the current box's tiles. When a syllable's boxes are full it lights up (`.lit`) and its `syllable` clip plays (the last one: the runner plays the word). |
| Scatole: tiles | `distractorsFor`: letters of the same kind (vowel/consonant colours would give it away) from `taughtLetters` (letters of pack words staged no later than the word). Level 1: 1 wrong tile, never a look-alike; level ≥ 2: 2, the look-alike first (`confusableOf`, m→n). |
| Scatole: miss | The tile shakes and fades for that box; `onAnswer` gets the word with that letter in its box ("nano"), so confusions count as in Dettato. Hint: the word's `syl` clip (as Il robot parla). |
| Production | `Round.production` → `Attempt.production`; core `isProduction` counts Scatole only when it is set (level ≥ 2). |
| Praise and order | `GAME_PRAISE`: Scatole `lode-ascoltato`. `OPENING_ORDER`: Scatole after Dettato. `ora-scatole-suoni` clip. |

Vero o falso? was replaced by Leggo e capisco on 2026-12-21 (next section).

## Leggo e capisco (replaces Vero o falso?, S26b)

The parents, 2026-12-21: a picture can't show a sentence ("Papà ama la mela" under a 🍎 tested only *mela*), and she must learn to read, write and understand, not match pictograms. The game has **no picture**. Review of the other games' pictures: [docs/review/pictures-in-games.md](review/pictures-in-games.md).

| Rule | What it means in code |
|---|---|
| Items | `leggo-capisco/round.ts`: custom items `lc:<sentence id>` (stage = the sentence's) for sentences with `questions`. `minStage` `m-p-l`, track `frasi`, skill `sentence-reading`, no preview. |
| Kinds by level | `kindsFor(sentence, level)`: level 1 `domanda`; level 2 adds `senso` (if the sentence has `nonsense`); level 3 adds `scrivi`. The rng picks one of them. |
| `domanda` | The sentence (alternating word colours), the question shown and **spoken at once** (`sentence/<id>/q<n>`: it doesn't give the answer, and it may use letters she hasn't met, CHI, DOVE), 3 written answers. The sentence is never read out before she answers; after the win it is said and the answer is underlined in it (`answerAt`, `.lc-answer`). Miss: "riprova" + the question again. |
| `senso` | "Quale frase ha senso?" (`ui/quale-frase`) and two sentences: hers and its nonsense twin ("La mela ama papà"). Only reading every word in order tells them apart. Miss: "riprova". |
| `scrivi` | The sentence plays; she builds it from its word tiles (lower case, a name keeps its capital, never dealt in order); ⌫ takes the last word back. Answers compare as plain lower-case words. Counts as production (`Round.production`). |
| Content | `sentences.json` `questions: [{ q, answer, wrong: [2] }]` (at most 3) and `nonsense`. The validator checks: the answer is part of the sentence, the wrong ones aren't, all three differ; answers and the nonsense sentence are readable at the sentence's stage; the nonsense isn't the sentence. |
| Praise and order | `GAME_PRAISE` `lode-letto`; `OPENING_ORDER` after Leggi e trova; `ora-leggo-capisco` clip. Old `vero-falso` attempts stay in the log and are ignored (no game has that id). |

## Games: Scrivi col dito, Dura o dolce? (S26)

Rules agreed with the parents on 2026-12-21. Consonants are only ever said as syllables.

| Rule | What it means in code |
|---|---|
| `<Trace>` (ui) | `packages/ui/src/components/Trace.tsx`: an SVG pad (100 × 100 box, `touch-action: none`), one path per stroke, the current stroke's green start dot (+ an arrow with the `full` guide). Pointer events collect her line; on lift `trace/math.ts` `strokeCounts`: ≥ 70% of the stroke covered, ≥ 75% of her line within 12 box units, begun within 18 of the start dot, going the stroke's way (where she is at ¼ and ¾ of her line). A line under 4 units is a stray touch (ignored). A stroke that doesn't count fades (`.p-trace-fade`, ink colour, never red). Traced strokes take the letter's colour (`tone`: vowel or consonant). `demo` draws the strokes itself with a 👆. |
| Strokes | `packages/ui/src/trace/letters.ts`: the 21 Italian capitals in stampato maiuscolo (top to bottom, left to right, one stroke per pen lift; O and C anticlockwise from the top) and lower-case b d p q (stem and bowl). Each stroke is a polyline (arcs every 10°). The pad's `data-strokes` holds them (tests trace them with Playwright's mouse). |
| Scrivi: items | `scrivi-dito/round.ts`: custom items `trace:<letter>` for every letter of Il suono della lettera with strokes, at the stage that teaches it (`minStage` `vowels`, track `lettere`, skill `letter-writing`, no preview). Own items, so tracing never holds `sound:<letter>` (her units) back; core `needsProduction('trace:…')` is true, so a traced letter turns gold only from level-2 tracing. |
| Scrivi: round | Prompt: the syllable then the word (Il suono della lettera's rotating `exampleClips`, "ma … mano"), with the word's picture; win: the letter's syllables in turn (a vowel: its sound). A faded stroke = `onAnswer('faded')`: a first-try miss and the hint (the prompt slowly, 👂 and the picture). Guide by level: 1 `full`, 2 `dots`, 3 `faint`; `production` from level 2 (core `isProduction` reads it, as for Scatole). Lower case: only b d p q, only with the parents' `letterCase: lower` (`RoundContext.letterCase`, from PlayScreen). Its demo is its own `HowTo` (the hand traces A). |
| Skip | `GameViewProps.onSkip` (runner `onSkip`): the round ends unscored and logs a `skip` event; a miss made before still counts. Scrivi's "Fatto" is hidden until it has keyboard focus. |
| Dura o dolce: items | `dura-dolce/round.ts` `cgStart`: picture words whose first syllable is C/G + A O U (hard), CH/GH + E I (hard) or C/G + E I (soft); CIA/GIA (C/G + I + vowel) left out. Kinds `leggi-dura`, `leggi-dolce` (stage = the word's) and `scrivi` (words before E or I, staged no earlier than the step with unit `che-chi`); core alternates the three kinds, so hard and soft take turns. `minStage` `c-g-soft` (hard and soft both taught), track `sillabe`, skill `c-g-rule`, not production. |
| Dura o dolce: play | `leggi`: the word written, the start boxed (`.dd-start`), no picture and no word before the answer; 🪨 / 🍬 always in that place (`answers`), said in turn as each lights up (`it/ui/dura`, `it/ui/dolce`, a `follow` sequence); after the answer the word is said and its picture appears. `scrivi`: picture + word said, the start's two spellings (`otherSpelling`: CE ↔ CHE, GI ↔ GHI), shuffled. Hint: the start shown and said, then the word slowly ("ce … cena"). |
| Dura o dolce: lesson | Parents (2026-12-21): "teach her all the combinations first, then she plays; later she can review it". Its `HowTo` is a lesson (`dura-dolce/Lesson.tsx`, steps in `steps.ts`): C then G, a card per start, hard first (CA CO CU, CHE CHI once unit `che-chi` is reached at the game's step), then soft (CE CI), then a summary card with both groups (each start taps to hear it). A card shows the start, its example picture word (earliest stage, then shortest), then 🪨 dura / 🍬 dolce, each appearing as its existing clip plays (syllable, word, `ui/dura`); ▶️ only once it has been said, 🔁 says it again. CHE and GHE have no picture word, so their cards show the start and 🪨 only. `ChildGame.lesson`: when the lesson isn't due (`needsDemo`), the runner opens the session with `LessonOffer` (📖 "Ripassa la lezione" / ▶️ "Gioca"); ❓ still replays it mid-session. Test mode shows the whole lesson (`taught` undefined). No new clips. |
| Praise and order | `GAME_PRAISE`: Scrivi `lode-scritto`, Dura o dolce `lode-guardato`. `OPENING_ORDER`: Scrivi after Il suono della lettera, Dura o dolce after Scatole dei suoni. Clips `ora-scrivi-dito`, `ora-dura-dolce`, `dura`, `dolce`. |
