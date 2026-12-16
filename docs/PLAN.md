# Parole: architecture and build plan

> Status and next steps live in [TRACKER.md](TRACKER.md). This file is the reference design. Session files quote the sections they need.

## Context

Parole is an Italian reading and spelling practice app for a 6-year-old with signs of dyslexia. There is a working one-file prototype (claude.ai artifact "Giochiamo con le parole", 607 lines, **10 games**, a calm corner and a parent area) and a plan doc of ten Claude Code prompts. The repo https://github.com/Nethanelb/parole exists, with CLAUDE.md, .gitignore and a README.

Before any code, the goal is a structure that is easy to grow: more games, more languages (Hebrew, which reads right to left, and French), a backend and AI-generated lessons. It must not turn into another single file.

**Decisions taken:**
- **Her device: Android.** Chrome on Android handles offline web apps and installed PWAs well: persistent storage is granted, background sync works and install is reliable. We design for Android and don't build iPhone workarounds now.
- **Playable first.** Milestone 1 has no backend: she plays offline with real Italian audio.
- **Supabase:** free plan, with a keep-alive GitHub Action (Milestone 2).
- **Repo:** public. Code and the base word list are public; nothing personal ever goes in it.

## Product rules for learning (added after review)

**1. Her notebook drives the practice.** The parent side is where we photograph her school notebook after each school session, so the games follow what her class is learning.
- Photo → Claude vision on the server → words, what she wrote, letter confusions, **and the curriculum stage the page shows** (e.g. "class is on the letters P and L, two-syllable words") → parent ticks what to keep → saved.
- Effects: notebook words become *current* practice; words she got wrong are weighted as hard; detected confusion pairs go into the letter games; **the detected stage moves her curriculum position**, which decides which *new* words to preview.
- No backend in Milestone 1, so the parent sets the stage by hand ("class is at letter …") in the local parent view. In Milestone 2, photos set it automatically, with the parent confirming.

**2. Every session mixes review, current and new.** This isn't only revision: she also gets ready for what's coming, so she meets words in class that she has already seen at home.
- **Default mix** (settable by parents): about 50% current (notebook / this stage), 30% review (due or hard words), 20% **preview** (words from the next 1–2 curriculum stages).
- **Curriculum map** (`data/it/curriculum.json`): the usual Italian first-grade order. Vowels → M, P, L, S, T, N, R, D, F, V, B → C/G hard and soft → double letters → digraphs and trigraphs (GN, GL, SC, CH, GH) → short sentences. Every word is tagged with the stage where it becomes readable.

**3. Confidence comes first.**
- **Meet the word first.** The first time she sees a preview word, it's a "meet" round with nothing to get wrong: hear it, see it with colour-coded syllables, tap to hear each syllable, a star for exploring. Only then can it appear in scored games, and at first only in the easiest ones (listening, picture choice).
- **The shape of a session:** start with 1–2 sure wins (mastered words), put the harder items in the middle, and end on a win. Never 2 preview items in a row.
- **Mistakes on preview words are recorded but don't lower mastery** for their first 3 appearances.
- **Ease off when she struggles.** After 2 misses in a row, the next item is an easy known word; at 3, the calm corner is offered (as now). If a session goes badly, the next one uses fewer preview words.
- **Stars for effort,** with an extra star for "you tried a new word!". The parent view shows "new words met this week" as a confidence measure, next to accuracy.
- The session builder in `core/session.ts` holds these rules, with unit tests for each.

## Games: proposed set

**Why these.** Italian is spelled almost exactly as it sounds, and school teaches it **syllable by syllable** (MA ME MI MO MU). Approaches that work for dyslexic children build reading up in steps: hearing the sounds inside words, linking sounds to letters, blending and splitting, then fluency. They also use touch and movement alongside sight and sound. The prototype covers hearing sounds and spelling well. It's thin on **syllable reading, blending, splitting into sounds and changing words**, and it ignores two classic Italian first-grade errors: **words run together or wrongly split** ("ilcane", "la mico") and **hard versus soft C and G** (CA/CE, GHI/GI).

Games are grouped into **5 tracks**, which follow the level ladder. The home screen shows the tracks, and the session builder picks games within the track where she is.

| Track | Games (★ = new) |
|---|---|
| **1. Ascolto** (sounds, no letters) | Quale parola? (minimal pairs) · Fai rima · Batti le sillabe · ★ **Il robot parla** (blending: "m-a-n-o" → pick the picture) · ★ **Scatole dei suoni** (tap one box per sound, then see the letters fill them in) |
| **2. Lettere** | ★ **Il suono della lettera** (sound → letter; *replaces* "La vocale giusta" by covering vowels too) · Che lettera? (M/N, S/Z, F/V, B/D) · b d p q · ★ **Scrivi col dito** (trace the letter with a finger, with stroke arrows; for b/d/p/q and the letter of the week) |
| **3. Sillabe** (the heart of Italian) | ★ **Il treno delle sillabe** (a consonant engine and vowel carriages join up: M+A → "MA", spoken; then read the syllable) · Costruisci la parola · ★ **Dura o dolce?** (CA CO CU CHE CHI vs CE CI; GA GO GU GHE GHI vs GE GI; from the C/G stage on) |
| **4. Parole** | Dettato magico · Una o due? · ★ **Cambia una lettera** (word chains such as mano → nano → naso → vaso; change one tile and hear the new word) · ★ **Parole buffe** (read made-up words like "tamo" or "lisu" aloud for a friendly alien; tests real decoding, because guessing doesn't work) |
| **5. Frasi** | Leggi e trova · ★ **Separa le parole** (tap the gaps: "ilcanecorre" → "il cane corre"; targets run-together and wrongly split words) · ★ **Vero o falso?** (a sentence and a picture: thumbs up or down) |

**Around the games (they build confidence):**
- **Incontra la parola** (meet the word), the round with nothing to get wrong for preview words, described above.
- ★ **Il mio album delle parole:** a sticker album where each word she has met or mastered becomes a sticker with its emoji. It's tangible proof of progress that she can flip through and show off. The album is a collection, not a score.
- The breathing corner, as it is now.

**Deliberately left out:** anything timed, including fast-naming drills, because of the no-timers rule. Free typing on a keyboard (tiles are easier). Speaking aloud with speech recognition (stays in "Later").

**When they get built:**
- **Milestone 1:**
  - The 9 ported games (all but "La vocale giusta").
  - Il suono della lettera, Il robot parla, Il treno delle sillabe, Separa le parole, Incontra la parola and the album.
  - That's 13 games, plus the meet round and the album, which is enough variety and covers the syllable core.
- **Milestone 1.5 (notebook-led progression, then game pack 2):** Scatole dei suoni, Scrivi col dito, Dura o dolce?, Cambia una lettera, Parole buffe and Vero o falso?
  - These need extra content (made-up words, word chains, C/G sets) and the tracing component.
- Each new game declares its **track, skill, eligible items and lowest curriculum stage**, so it only appears once she has the letters it needs.

## What the prototype teaches us (problems to fix in the structure)

| In the prototype | Problem | In the new structure |
|---|---|---|
| Content split across 6 constants (`BASE`, `EM`, `MIN`, `RHY`, `DBL`, `SENT`) | The same word is defined in several places, and there's no validation | One **word bank** per language; pairs, rhymes, doubles and sentences refer to words by id; Zod validation in CI |
| Each game builds HTML strings with `innerHTML` | Round logic and drawing are mixed together, so nothing can be tested | Each game = a **pure `buildRound()`** (tested with Vitest) + a **Preact view** |
| `say()` uses the phone's voice, then Claude's voice | The bad accent, plus a network dependency | **Audio clips by id** from a manifest; missing clip → show the word and log the gap |
| State is a blob of counters (`S.st`, `S.wd`) in localStorage | Can't sync, can't recompute, can be lost | **An attempts log that is only ever added to** (IndexedDB); progress is *calculated* from it by pure functions |
| Language rules hard-coded (`VOW`, `PAIRS`, `HINT`) | Blocks Hebrew and French | A **per-language config** (alphabet, vowels, confusable pairs, hints, text direction) |
| `claude.use("db"/"tts"/"sample")` | These only work inside claude.ai | Milestone 1: local only. Milestone 2: Supabase |
| The b/d/p/q game speaks letter *names* ("bi", "di") | Fine for that game, but the plan's letter-*sound* game needs real sounds (/m/) | Letter clips are typed `name` or `sound` |

## Repository structure

```
parole/
├─ apps/
│  ├─ child/                 Preact + Vite PWA (Italian UI)
│  │  └─ src/
│  │     ├─ app/             shell, hash router, parent gate, update prompt
│  │     ├─ games/           one folder per game: round.ts (pure) + View.tsx + e2e
│  │     ├─ session/         session runner (6 rounds, stars, streak → calm offer)
│  │     ├─ audio/           clip player, cache, missing-clip log
│  │     ├─ data/            Dexie database + repositories (attempts, packs, settings)
│  │     ├─ calm/            breathing corner
│  │     ├─ parent-local/    milestone 1 progress view behind a parent gate
│  │     └─ i18n/it.json
│  └─ parent/                dashboard (English UI), milestone 2
├─ packages/
│  ├─ core/                  PURE TS, no DOM, no storage: types, language config,
│  │                         progress-from-attempts, adaptive weighting, scheduler,
│  │                         ladder, session builder, sync contract (Zod)
│  ├─ content/               Zod schemas + loaders + validators
│  │  └─ data/it/            words.json, relations.json (pairs/rhymes/doubles),
│  │                         sentences.json, letters.json, language.json
│  ├─ audio-assets/          generated + human MP3 clips + manifest.json (it/…)
│  └─ ui/                    design tokens, self-hosted font, <ColoredWord>, <Option>,
│                            <TapButton> (56 px min), dark mode and reduced motion
├─ tools/audio/              TTS adapters (Google, Azure), audition, generate, review page
├─ supabase/                 migrations, edge functions, SQL tests (milestone 2)
├─ docs/
│  ├─ architecture.md        this structure + diagram + dependency rules
│  ├─ adr/                   one short file per decision (0001-pwa-android-first.md …)
│  └─ content-guide.md       how to add words, pairs, sentences, a language
├─ prototype/index.html      reference only, not built
├─ .github/workflows/        ci.yml (lint/types/test/e2e), deploy.yml (Pages), keepalive.yml (M2)
└─ CLAUDE.md, README.md
```

**Dependency rules** (enforced with TypeScript project references and a lint rule):
- `core` depends on nothing in the repo; `content` depends on `core` only.
- `ui` depends on nothing in the repo; apps depend on packages, **never the other way round**.
- Games never touch Dexie or audio files directly: they receive items and report answers to the session runner.
- `supabase/functions` import `core` (the same skill-model code runs on the phone and the server).

## Key designs

**Content model (`packages/content`)**
- `Word { id, text, syllables[], emoji, tags[], stage, source: base|notebook }`. The id is a stable lowercase slug; `stage` refers to the curriculum map.
- `Curriculum { stages[{ id, order, letters[], patterns[], label }] }`, one per language.
- `Relations`: `minimalPairs[[id,id]]`, `rhymeGroups[[id…]]`, `doubles[{correct, wrong, emoji}]`.
- `Sentence { id, text, emoji, wordIds[] }`.
- `LetterSound { letter, kind: name|sound, ipa }`.
- `LanguageConfig { code, dir: ltr|rtl, vowels, alphabet, confusablePairs, hints }`.
- A CI validator checks that every reference resolves, that the syllables join back into the word, that every emoji is present and that every clip exists in the manifest (or is listed as a known gap).
- **LessonPack** `{ id, version, lang, wordIds, relations, sentences, audioManifestVersion }`. The base pack is built from the repo; personal packs come from the server in milestone 2.

**Game interface**
```ts
interface Game<R> {
  id: GameId; skill: SkillId;
  eligible(pack, lang): Item[];               // which items fit this game
  buildRound(item, ctx: {pack, lang, rng}): R; // pure: prompt, options, correctId, clipIds, hints
  View: ComponentType<{round: R; onAnswer(choiceId): Outcome}>;
}
```
The `rng` can be seeded, so tests are repeatable. A registry lists the games, and the home menu is generated from it.

**Attempts log (the source of truth)**
`Attempt { id(uuid), deviceId, childId, ts, gameId, skill, itemId, correctFirstTry, wrongChoice?, responseMs, packVersion, synced }`.
`core/progress.ts` calculates mastery per skill, per-word error counts, letter-pair confusions and star totals from the attempts. The prototype's weighting (`1 + hard*3 + errors*2`) is ported into `core/adaptive.ts` as a starting point. The level ladder came in S18b (`progression.ts`); strict multi-day mastery and Leitner boxes come in M1.5 (S21), based on [the grade 1 research report](research/italian-grade1-progression.md).

**Audio**
- Clip ids are predictable: `it/word/mano/normal|slow|syl`, `it/letter/m/sound`, `it/sentence/s012/normal`, `it/ui/bravissima`.
- `manifest.json`: `{ id, file, durationMs, sha256, source: tts|human, voice, review: pending|ok|flagged }`.
- MP3, mono, about 48 kbps. A file in `human/<id>.mp3` always wins over a generated one.
- The service worker caches clips at runtime; the base pack's clips are downloaded on first run, with progress shown.
- **No speech synthesis anywhere in the child app.** A missing clip shows the word and logs the gap.

## Milestones

### Milestone 1: she plays offline on her Android phone (no backend)
1. **Scaffold and CI/CD**
   - pnpm workspaces, TypeScript strict with project references, Biome (lint + format), Vitest, Playwright (Pixel 7 profile).
   - vite-plugin-pwa (Workbox), with the child app at `/` and the parent app placeholder at `/parents/`.
   - GitHub Actions: `ci.yml` on every PR and push; `deploy.yml` to Pages on `main`. Enable Pages (source: GitHub Actions).
   - `docs/architecture.md` and the first ADRs; update CLAUDE.md with the structure and dependency rules.
   - Test: the app loads, goes offline, reloads and still shows home.
2. **Content, curriculum and core**
   - Schemas and validators.
   - Move all the prototype's content into `data/it/*.json`: about 50 words, 8 minimal pairs, 7 rhyme groups, 9 doubles and 12 sentences.
   - Add the curriculum map, and grow the bank to about 150 words tagged by stage, so there are always words to preview.
   - `core`: progress, adaptive weighting, **session builder with the review/current/preview mix and the confidence rules**, curriculum position, language config. Unit tests throughout, including simulated sessions.
3. **Child data and audio layer**
   - Dexie database (attempts, settings, pack cache); ask for persistent storage.
   - Clip player with the missing-clip log; silent placeholder clips for now.
4. **Game framework and first 3 games:** "Quale parola?" (minimal pairs), "Che lettera?" and "Costruisci la parola" (syllables), **plus the "meet the word" round**. Also the session runner, stars, gentle hints, easing off after misses, the calm corner and the home screen built from the registry. One offline Playwright test per game.
5. **The other ported games** (rhymes, syllable counting, b/d/p/q, dictation, single or double letters, reading) **plus the new Milestone 1 games:** Il suono della lettera, Il robot parla, Il treno delle sillabe, Separa le parole and the word album. Home is organised by the 5 tracks.
6. **Audio pipeline**
   - `tools/audio`: Google and Azure adapters, with keys in `.env` only.
   - An `audition` command: the same 20 words in every voice.
   - A `generate` command (3 clips per word, letter sounds from IPA through SSML) and a local review page (Approve/Flag, saved to the manifest).
   - A recording guide for the native speaker.
7. **On her phone**
   - Install from Pages; a local progress view behind a parent gate (port of the prototype's stats).
   - **A manual "class is at stage …" setting and a "words from her notebook" form where parents type words by hand**, until photo reading arrives in Milestone 2.
   - A manual checklist: airplane mode, cold start, an update while offline.

**Done when:** she installs it from the Pages URL, plays all 13 Milestone 1 games in airplane mode with approved Italian audio, and her progress survives app updates.

### Milestone 1.5: notebook-led progression, then game pack 2
First (S20–S24, from [the grade 1 research report](research/italian-grade1-progression.md)): the curriculum as units with prerequisites in the class's own order, strict multi-day mastery with expanding review, two frontiers (school vs hers) and a gap rule that sets the pace, voicing vs mirror confusions, and fluency and daily dose for parents. Then (S25–S27) the games: Scatole dei suoni, Scrivi col dito (a pointer-events tracing component in `ui`), Dura o dolce?, Cambia una lettera, Parole buffe and Vero o falso?, with the content they need (made-up word list, word chains, C/G sets). This can run alongside the start of Milestone 2.

### Milestone 2: backend, sync and dashboard
- Supabase in the EU.
  - **Tables:** families, parents, children, devices, attempts, lesson_packs, words, audio_review.
  - **Access rules:** row-level security for parents only. **The child's phone never queries tables directly:** it calls the `/sync` and `/pair` edge functions with a device token, and those functions check the token.
  - Login: email magic link. Pairing: a 6-digit code.
- Sync service on the phone: batched, sent once per attempt id, on app open, on reconnect and in the background.
- `keepalive.yml` pings the project every 3 days.
- **Notebook photos, the headline feature of Milestone 2:**
  - Upload in the dashboard (phone camera) → `/notebook` edge function → Claude vision → words, what she wrote, confusion pairs and the curriculum stage → parent review → saved.
  - The photo is deleted immediately.
  - New words get synthetic audio right away from the server's TTS adapter, marked `pending` for native review, and reach her phone in a personal pack at the next sync.
- Dashboard v1:
  - sign-in, pairing, notebook upload and review
  - curriculum position, which she can confirm or change
  - mix settings (current / review / preview)
  - overview charts, including new words met per week, confusion heatmap and trickiest words
  - settings, data export and delete
  - the "practice aid, not a diagnosis" notice

### Milestone 3: smart practice
- ~~Leitner boxes and the level ladder~~: moved to M1.5 (S21, expanding boxes from the research report; the level ladder came in S18b).
- A pack generator edge function. Claude writes short sentences and distractors **from current and preview words**, checked against the schema and the approved-word list; then audio is queued and the pack waits for parent approval.
- The audio review screen moves into the dashboard.

### Milestone 4: hardening and release
Flaky and slow network tests, storage quota handling, a privacy and security review, a content security policy, an accessibility audit, database backups, and a release checklist.

### Later
Hebrew (the right-to-left layout is designed in now, through `dir` in the language config), French, reading aloud.

## Process
- One branch and one PR per step, so CI runs before anything merges to `main`; conventional commits.
- Each step updates its docs; definition of done as in CLAUDE.md.
- Step 1 adds the three learning rules above (notebook-driven practice, the review/current/preview mix, confidence first) to CLAUDE.md, so every later task follows them.
- After approval: update the plan doc with these changes (as suggestions) so the doc and the repo agree.

## Not code, but on the critical path (start now)
- **Voice audition** with an Italian speaker (needs Google Cloud and Azure keys before step 6).
- **Human recordings** of the core ~100 words and all letter sounds.
- **Expanding the word list** from about 50 to about 150 words that are easy to sound out, with syllables and emoji. I can draft it; a teacher should check it.

## Verification
- `pnpm lint && pnpm typecheck && pnpm test` passes in CI on every PR.
- `pnpm e2e`: Playwright on the Pixel profile; every game finishes a session with the network blocked after the first load.
- The content validator fails CI on a broken reference, a bad syllable split or a missing clip.
- After each deploy: open the Pages URL on her Android phone, install it, switch to airplane mode, close and reopen it, then play each game.
- Milestone 2: SQL tests for the access rules (another family's data can't be read), and an offline session followed by reconnecting uploads each attempt exactly once.
