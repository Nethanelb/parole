# Parole: project rules for Claude Code

> **Start every session by reading [docs/TRACKER.md](docs/TRACKER.md)** and follow its session protocol: work only on the session marked `NEXT`, read only the files that session lists, and update the tracker before you finish. **Every session ends by writing the next session's prompt into the tracker's "Next prompt" section and giving it to the user in a code block** (see the protocol). The full design is in [docs/PLAN.md](docs/PLAN.md).

Parole is an offline-first learning app for a 6-year-old with signs of dyslexia in reading and spelling. At school she learns Italian (main language), Hebrew and English; at home the family speaks French. **Version 1 is Italian only**, but the code must make adding languages easy.

## Products in this repo

1. **Child app** (`apps/child`): a phone-first PWA that works fully offline and syncs when on Wi-Fi.
2. **Parent dashboard** (`apps/parent`): a web app for both parents to track progress, add notebook photos and approve new exercises.

Hosting: static front ends on GitHub Pages (child at `/`, parent at `/parents/`); backend on Supabase in an EU region.

## Sessions

Start every session by reading docs/TRACKER.md.

## Structure and dependency rules

pnpm monorepo: `apps/*` (child, parent), `packages/*` (core, content, ui, audio-assets), `tools/*`. Details in [docs/architecture.md](docs/architecture.md).

- `core` is pure TypeScript (no DOM, no storage) and depends on nothing in the repo.
- `content` depends on `core` only. `ui` depends on nothing in the repo.
- Apps depend on packages, never the other way round.
- Games never touch Dexie or audio files directly: they get items and report answers to the session runner.
- `pnpm deps` (part of `pnpm check`) enforces these rules; TypeScript project references back them up.
- The attempts log is the source of truth; progress is always computed from it.
- `prototype/index.html` is reference only: never build, lint or import it.

## Learning rules

- **Notebook-driven practice.** Words from her school notebook are *current* practice; words she got wrong weigh more; the class's curriculum stage decides which new words to preview.
- **Session mix** (parents can change it): about 50% current, 30% review (due or hard), 20% preview (next 1–2 curriculum stages).
- **Confidence first:**
  - A preview word starts with a "meet" round with nothing to get wrong, then only easy games at first.
  - Start with 1–2 sure wins and end on a win. Never 2 preview items in a row.
  - Mistakes on a preview word don't lower mastery for its first 3 appearances.
  - After 2 misses in a row, the next item is an easy known word; at 3, offer the calm corner.
- These rules live in `core` (session builder) with a unit test for each.

## Rules

### Language
- Child UI text is Italian; parent UI is English. Use i18n files from day one. No hard-coded UI strings.

### Tone of play
- No timers, no penalties, no red crosses. A wrong answer gets a gentle hint and a retry.
- Sessions are about 6 rounds.
- A calm-breathing corner is always one tap away.
- Rewards are for effort, not speed.

### Dyslexia-friendly design
- Self-hosted sans-serif font with open letterforms (no third-party font CDNs).
- Large text, generous letter and line spacing, cream background, left-aligned.
- No italics, no justified text.
- Vowels and consonants in two fixed colours, used consistently everywhere.
- Tap targets at least 56 px.
- Respect `prefers-reduced-motion` and dark mode.

### Audio
- All speech is pre-generated audio files shipped with lesson packs.
- The app never uses browser speech synthesis, except as a clearly logged emergency fallback when a clip is missing. Preferred fallback: log the gap and show 🔇; show the word only where it is not the answer (a meet card), never in a round (it would give the answer away; parents, S19b).

### Offline
- Every game must work in airplane mode after the first sync.
- Each game needs a Playwright test that proves it.
- Never lose unsynced attempts: cache updates and pruning must not touch unsynced rows.

### Privacy
- Collect the minimum. Children: first name or nickname and birth year only.
- No analytics, trackers or third-party SDKs in the child app.
- Notebook photos are deleted right after extraction; never stored.
- GDPR-aware (EU hosting), with data export and delete.
- The app is a practice aid, not a diagnosis or treatment. Say so in the parent UI.
- The repo is public: anything about her (reports, logs, answers) leaves the phone only sealed with the report public key (`@parole/sealed`). Never commit `pnpm reports` output.

### Engineering
- TypeScript strict, small modules.
- Vitest for unit tests, Playwright for end-to-end and offline tests.
- No secrets in the repo. Claude and TTS keys live only as Supabase server secrets; local keys go in `.env` files, which are git-ignored.
- Conventional commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- Update docs with each change.

## Definition of done (every task)
- Tests pass.
- Works offline.
- Accessible (keyboard, screen reader labels, contrast, tap size).
- README updated.
