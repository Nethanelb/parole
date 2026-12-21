# Parole

[![ci](https://github.com/Nethanelb/parole/actions/workflows/ci.yml/badge.svg)](https://github.com/Nethanelb/parole/actions/workflows/ci.yml)

An offline-first learning app for a young reader who finds reading and spelling hard. Version 1: Italian.

- `apps/child`: phone-first PWA, plays fully offline, syncs on Wi-Fi
- `apps/parent`: parent dashboard (progress, notebook photos, pack approval, audio review)
- `packages/core`: pure TypeScript: shared types, skill model, session builder
- `packages/content`: word bank and lesson-pack schemas; data in `data/<lang>/*.json` (hand-made `words.json` + generated `words-bank.json`), checked by `pnpm content:check` (see [docs/content-guide.md](docs/content-guide.md))
- `packages/ui`: design tokens and shared Preact components
- `packages/audio-assets`: pre-generated audio clips and manifest
- `packages/picture-assets`: ARASAAC pictograms the parents picked (not our work: CC BY-NC-SA, see its README)
- `supabase/`: database migrations and edge functions (EU region)
- `tools/audio`: pre-generated speech pipeline
- `tools/wordbank`: the word-bank import (`pnpm words:import`: candidates, filters, syllables, pictures) and pictograms (`pnpm words:pictures`)
- `prototype/index.html`: the original ten-game prototype (reference only)

## For parents

Parole is a practice aid, not a diagnosis or treatment. The parent area reports what it sees over time (mistakes on letters her class has done, how quickly she answers), never a label: in Italy a reading or spelling difficulty can only be diagnosed from the end of classe seconda.

### How to install

1. On her Android phone, open **https://nethanelb.github.io/parole/** in Chrome, on Wi-Fi.
2. Menu ⋮ → **Install app** (on some phones: "Add to Home screen" → Install). The icon is a blue **P** and a pink **a** on a cream tile.
3. Open Parole from the icon and wait for the download bar to finish (about 19 MB of recorded voices, ~3,700 files). From then on it works in airplane mode.
4. When a new version is out, a banner says "C'è una versione nuova ✨" the next time the app is opened online: tap **Aggiorna**. Her progress is kept.

### How to tell the app what her class has done

A new phone starts at the vowels. Home → **Per mamma e papà** → hold the button 3 seconds → answer the sum → **🏫 What has her class done?**: tick every letter and sound her class has done, in her class's own order (N L P R first, or M P B L…). What a unit needs is ticked with it (hard C/G ticks the simple consonants), with a note. Mark ⭐ this week's units: new words come from those, earlier ones are reviewed, and the next units in the usual order are previewed. The ticks say where school is (they pick her current words and previews); since S22g they no longer open games or letters: her own step moves when she passes a **🎯 Verifica**, and the card says "School is at X, she is at Y, about N weeks apart at this pace". Phones that had a class stage before keep it, as ticked units. The units and their prerequisites are in `packages/content/data/it/units.json` ([rules](docs/architecture.md#units-and-her-classs-order-s20)).

### How to add notebook words

In the parent area → **📓 Notebook words**: type a word from her school notebook, split it into syllables with `-` (`ca-sa`), pick a picture if there is one, and fill in **She wrote** with her spelling when she got it wrong. Those words become current practice and come up more often when she misspelled them. They have no recorded voice yet: the game shows the word instead.

### How to look at the new words

The app has about 1,000 words (S22b): the 149 hand-made ones and a generated word bank. Each unit has a short list to skim in `docs/review/bank-it/` (word, syllables, picture). Tick anything odd for a 6-year-old, a wrong split or a picture that doesn't fit, and tell Claude, or fix it yourself: a word to remove goes on one line of `tools/wordbank/it/deny.txt`, a split in `tools/wordbank/it/syllables.txt`, a picture in `tools/wordbank/it/pictures.txt`; then `pnpm words:import` and `pnpm content:review`. Words with no fitting emoji can get an ARASAAC pictogram (S22c): `pnpm words:pictures` makes a page with up to 4 candidates per word; you tap the one that shows the word (or "nessuna") and paste the copied line to Claude. Only pictures a parent picked are used. Words with no picture at all play in the listening and spelling games (Dettato, Costruisci la parola) with 👂 instead of a picture. Where the words and pictures come from: [docs/wordbank-sources.md](docs/wordbank-sources.md).

### Credits

Pictograms: Sergio Palao. Source: [ARASAAC](https://arasaac.org). Licence: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Owner: Government of Aragón (Spain). Parole is free and non-commercial; the pictograms keep their own licence (`packages/picture-assets/README.md`).

### How to see how she is doing

Stars are for effort (S22e): one for every round she finishes, hints and retries included. Ten fill the jar at the top of the screen; a full jar shows 🎁 on home and she picks one of 3 stickers for "I miei premi" in her album. ⏸ in a game pauses it (also when the screen turns off): the time away never counts as slow. Words no picture can show (mio, la, di, noi…: `packages/content/data/it/function-words.json`) have no picture, so only reading and spelling games play them.

Every game shows how to play (S22f): the first time, after a week away, and whenever she taps ❓, a hand plays one round with its sound, then ▶️ glows for her turn. If she starts guessing (many retries, or wrong taps before the word has been said), the demo plays again; if it goes on, the game ends on an easy win, "Ora giochiamo a …" offers a game she does well in, and the guessed game rests for the day (back the next day one level easier; the parent area says "not ready yet" with the date). Fai rima is played by ear: pictures only, her word and each choice said in turn while its picture lights up, 2 choices at first.

**Her Verifica and games one at a time (S22g).** Every 3 days (since S26d; home then shows only 🎯 "Verifica, prima questa, poi si gioca", or start it from the parent area's **🎯 Verifica** card) she does a short dictation with a parent: the app says about 10 letters or words she has learned and 2 from her next step, she types each with Dettato's tiles. One try each, no hints, nothing red, "ok, avanti"; she picks a sticker at the end and never sees a score. 8 of 10 right moves **her own step** on (it may pass her class); the parents see each score, what she missed and the date, and can set her step back. Games open **one at a time**, easy to hard (Il suono della lettera → Scrivi col dito → La prima vocale → Batti le sillabe → Il robot parla → Fai rima → Quale parola → Il treno → Costruisci → Dettato → Scatole dei suoni → Dura o dolce? → Che lettera → b d p q → Leggi e trova → Leggo e capisco → Separa → Una o due): the next opens after 2 good sessions of the newest, with its demo; a reading game waits until her own step has its letters. Listening games (Batti, Fai rima, Il robot parla, Quale parola, La prima vocale) never need her to read, so they come at the vowels too; the new **La prima vocale** says a word (*ape*) and she taps its first vowel. When this update arrives, games she already does well stay open and the others come back in turn.

**Learning or memorising? (S26d).** She likes to learn a few answers by heart, so the app checks that high scores are real. A game whose last 4 sessions were nearly all right on the same few words counts as memorised: the Verifica then comes the next day instead of after 3 days, and asks those words away from the game. Words she misses in a Verifica come up more in every game until the next one, and are asked again first. Each game's latest words come back less often, so the answers keep changing. Her first game each day is the one she has played least that week; after it she chooses. The parent area's **🔍 Learning or memorising?** card shows the memorised games, the words she gets right in games but missed in the test, her sessions of each game this week (a game she avoids shows "none yet"), and when the next Verifica comes; it also has the switch for these home rules.

On her home screen each game has a green bar that fills a part with each good session of that game (at least 80% right first time), and a ⭐ "Sfida!" when the short check is ready: after 5 good sessions (4 if each was 95% or more) and once most of its letters or words are secure. Since S22g passing it makes **that game** harder (its level 1 → 2 → 3: more choices, lower case, no picture); new letters come only from her Verifica. Two sessions in a row under 60% pause the game (nothing new, easier rounds) until a better one. Earlier steps keep coming back as review, a level harder. Her bars never go back down. The parent area's **📈 Next level** card shows the real numbers per game ("3 of 5 good sessions, 4 of 5 secure", its level) and the next game to open. Rules: [docs/architecture.md](docs/architecture.md#verifica-and-games-one-at-a-time-s22g).

Also in the parent area: the practice mix, capitals or lower case, how she is learning (per letter, week by week), and a test mode to try every game (even ones her stage hasn't reached) without saving anything. If your own tries were saved as hers, **Clear practice history** removes only the last hour's or today's answers (or everything), and **Undo the last clear** puts them back. Before each release we run the [manual test checklist](docs/manual-test-checklist.md) on her phone.

### How to report a problem

In the parent area → **🐞 Report a problem** (the first card): pick the round it was about ("10:42 · Che lettera? · pane ✗"; the list shows her latest rounds, test mode included) or "Not about one round", and say what went wrong. To speak instead of typing, tap the 🎤 on the phone's keyboard (Gboard, or Wispr Flow's keyboard). The app adds what was on screen and what happened before it, so a few words are enough. **📨 Make this week's summary** saves a summary of her week (days, games, wrong picks, calm corner, sound problems).

**During play:** hold the faint **🐞** in the game's top bar for 3 seconds (a tap does nothing, so she can't open it by accident). In test mode a parent is the one playing, so the 🐞 is in full colour and one tap opens it. The game pauses and a short form opens about the round on screen; save it and tap "Back to the game", then ▶️.

Reports are **locked on the phone** and go to our private inbox (Supabase, EU) **by themselves** as soon as the phone is online; offline they wait. Each one in the list says "sent … ✓" or "waiting to send"; **Send now** retries at once. **Copy** puts the same locked text on the clipboard, to paste anywhere instead. Never write her full name in a note.

## For developers: where things are

Project rules live in [CLAUDE.md](CLAUDE.md). Build progress: [docs/TRACKER.md](docs/TRACKER.md). Design: [docs/PLAN.md](docs/PLAN.md). Architecture and dependency rules: [docs/architecture.md](docs/architecture.md); decisions: [docs/adr/](docs/adr/).

## Development

Requirements: Node 24 (see `.nvmrc`) and pnpm 11 (`corepack enable` picks the version from `package.json`).

```sh
pnpm install
pnpm check     # lint + typecheck + unit tests + dependency guard + content check + audio check
pnpm format    # format code with Biome
pnpm test      # unit tests only (Vitest)
pnpm deps      # dependency guard only
pnpm content:check  # validate lesson content (data/<lang>/*.json)
pnpm content:stages # write computed default stages into words/sentences JSON (stages come from units.json + curriculum.json)
pnpm content:review # regenerate docs/review/word-bank-it.md (teacher sheet) and the per-unit skim lists in docs/review/bank-it/
pnpm words:import    # build the word bank (data/it/words-bank.json) from tools/wordbank/it/*.txt; report in docs/review/word-bank-import-it.md
pnpm words:freq      # mark rare candidates (frequency list, cached locally, not committed)
pnpm words:pictures  # ARASAAC candidates for words with no emoji → review page in tools/wordbank/.cache/review/ (git-ignored)
pnpm words:pictures apply "pictograms: mora=8360 sera=- …"  # record the parents' picks, copy the PNGs, write data/it/pictograms.json
pnpm audio:audition     # voice audition: 20 items in each TTS voice → tools/audio/audition/index.html
pnpm audio:generate     # make every clip with the chosen voices (needs tools/audio/.env); skips unchanged ones
pnpm audio:review       # review page at http://127.0.0.1:4310/: play, approve or flag each clip
pnpm audio:check        # every clip needed up to the "doubles" stage is real audio (part of pnpm check)
pnpm audio:checklist    # optional: docs/review/recording-checklist-it.md for human recordings
pnpm audio:import <dir> # optional: phone recordings → packages/audio-assets/human/ (needs ffmpeg)
pnpm reports            # unread reports from the inbox, opened by the server (needs PAROLE_READER_TOKEN)
pnpm reports --all      # read ones too; --done 3,4 marks reports read
pnpm reports --paste    # unlock a report pasted on stdin (sent with "Copy"; needs PAROLE_REPORT_KEY)
pnpm reports --github   # the old way: open parole-report GitHub issues
pnpm reports:keys       # once: make the report key pair (refuses to replace an existing key)
pnpm reports:deploy     # the inbox on Supabase: table + 2 edge functions (needs SUPABASE_ACCESS_TOKEN)
```

## Local development

```sh
pnpm --filter child dev       # child app at http://localhost:5173/parole/
pnpm --filter parent dev      # parent placeholder at http://localhost:5173/parole/parents/
pnpm --filter child build     # production build with the service worker, in apps/child/dist
pnpm --filter child preview   # serve that build at http://localhost:4173/parole/
pnpm --filter child icons     # redraw the "Pa" app icons (blue P, pink a)
```

The service worker only runs in a build (`build` + `preview`), not in `dev`. Both apps read their base path from `BASE_PATH` (defaults: `/parole/` and `/parole/parents/`).

End-to-end and offline tests use Playwright on a Pixel 7 profile:

```sh
pnpm exec playwright install chromium   # once
pnpm e2e                                # builds the child app with --mode test (keeps the demo game), previews it, runs apps/*/e2e
```

Design system: import `@parole/ui/styles.css` once per app. It brings the self-hosted Andika font (from `@fontsource/andika`, never a CDN), the colour tokens from the prototype (cream background, pink vowels, blue consonants, dark mode), 56 px tap targets and a reduced-motion reset. Components: `TapButton`, `ColoredWord`, `Option`, `Stars`. Child UI text lives in `apps/child/src/i18n/it.json` and goes through `t(key)`.

Local storage: the child app keeps the attempts log, a progress snapshot, settings and notebook words in IndexedDB (Dexie) through the repositories in `apps/child/src/data/` (see [docs/architecture.md](docs/architecture.md#child-data-layer-s08)). To start over in a browser, clear the site data for the app's origin.

Audio: the child app plays pre-generated clips by id (`it/word/mano/normal`, see `core/src/clips.ts`) from `packages/audio-assets/manifest.json`; the build copies the manifest and `clips/` to `audio/`. Words and letters show in capitals by default (grade 1), lower case from the parent area; parents can try the games in test mode (nothing saved) and clear the practice history (last hour, today or everything; the last clear can be undone: `data/clearHistory.ts`). Letter sounds start at 75% and speed up to 100% as she learns each letter; consonants are said by their syllables ("ba … be … bi"), as Italian classes teach them, because the voice cannot say a consonant alone; the parents pick each syllable take by ear (`pnpm audio:takes`, `pnpm audio:pick`) ([docs/audio-letter-sounds.md](docs/audio-letter-sounds.md)). Sessions get harder as she gets better (S18b): each word or letter has a level (more choices, closer look-alikes, lower case at level 3), and once most of a stage is mastered a game gives her a short check ("Sfida") that, passed, moves her on to the next stage's letters and words, ahead of the class stage if she is ready (parents can set her back). Rules: [docs/architecture.md](docs/architecture.md#progression-learn--play--check--move-on-s18b). Since S18c the app measures tries and answer time (for the parents only: never a timer for her), spends practice on what she finds hard (mistakes, extra tries, slower than her own usual, not seen for days), picks look-alike letters from her own mix-ups, and doesn't count a right answer straight after a mistake as learned; Sfida rounds hide pictures so only reading gets them right. Parents see per-letter accuracy, tries and time, a week-by-week history and what comes next in "How she is learning". Rules: [docs/architecture.md](docs/architecture.md#measure-focus-dont-reward-memory-s18c). Since S21 "mastered" is strict: right without a hint on 3 separate days with a gap, recently right (words: spelling or building them), so album gold, Solid and the Sfida come over days, not in one sitting; older items come back on a growing schedule (1 day, 3 days, a week, 2 weeks, a month), and items she gets right but slowly stay in practice ("Right, still taking time"). Rules: [docs/architecture.md](docs/architecture.md#mastery-and-review-s21). Since S22 new material follows the gap between what her class has done and what is solid for her: when she is 2 or more units behind, the app stops previewing and consolidates the oldest one; when she is with her class, it previews only the next 2 units; a run of harder sessions slows it down (1 new item, easier rounds) and a run of easy ones speeds it up (3). The Sfida moves a game at most one step past the class (since S22d it no longer waits for everything done in class to be solid). Parents see why in "🧭 Her frontier and the class", which also asks "Which letter this week?" after 2 weeks without an update (the app then assumes the class moved on slowly, at most 2 units). Rules: [docs/architecture.md](docs/architecture.md#frontiers-and-pace-s22). Since S23 the app tells mixed-up sounds (P/B, T/D, F/V, C/G) from flipped letters (b/d, p/q): a pair she swaps on 2 different days gets each letter practised alone, then a few Quale parola rounds with both words written (topo / dopo) and the tip "put a hand on your throat: does it vibrate?"; flipped letters stay in capitals and never come in back-to-back rounds; and no session introduces both letters of a pair as new. Parents see "Sounds she mixes up" and "Letters she flips" in "How she is learning". Rules: [docs/architecture.md](docs/architecture.md#voicing-and-mirror-confusions-s23). Since S24 parents see "📅 Daily practice" (days played this week, against an aim of about 5 short days, and minutes a day; she never sees days or streaks) and "Getting quicker?" (her time on letters and syllables she already gets right, this week against before); every game shows letters (Batti le sillabe writes each syllable over its clap after the win); and the end screen says one line of praise for her effort ("Hai riprovato senza arrenderti", "Hai ascoltato ogni suono"…), written as it is said. Rules and the game audit: [docs/architecture.md](docs/architecture.md#fluency-daily-dose-every-game-reads-and-spells-s24). S25 adds two games (16 in all): **Scatole dei suoni** (parole, from M P L: the word plays, she fills one box per letter, grouped by syllable, choosing each letter from 2 tiles, or 3 with a look-alike from level 2; a full syllable lights up and is said) and Vero o falso?, which the parents replaced on 2026-12-21 with **Leggo e capisco** (frasi, from M P L, no picture: she reads a sentence and answers a spoken question by tapping a written answer; from level 2 she also picks which of two sentences makes sense, and at level 3 she hears a sentence and builds it from its words). Scatole opens after Dettato, Leggo e capisco after Leggi e trova. Rules: [docs/architecture.md](docs/architecture.md#games-scatole-dei-suoni-s25) and [Leggo e capisco](docs/architecture.md#leggo-e-capisco-replaces-vero-o-falso-s26b); what pictures do in the other games: [docs/review/pictures-in-games.md](docs/review/pictures-in-games.md). S26 adds two more (18 in all): **Scrivi col dito** (lettere, from the vowels: she hears "ma … mano" and traces the capital M with her finger, stroke by stroke from a green dot; a wobbly line just fades and she tries that stroke again; then "ma me mi mo mu" is said; the guide gets lighter at levels 2 and 3, and lower-case b d p q are traced when the parents choose lower case) and **Dura o dolce?** (sillabe, once C and G hard and soft are taught: she reads a word with its C/G start boxed and taps 🪨 dura or 🍬 dolce; once CHE CHI is taught, she also hears a word and picks how it starts, CHI or CI). Before her first session of Dura o dolce?, a lesson shows every combination one card at a time (CA CO CU, CHE CHI once taught, CE CI, then the same for G), each with its sound, a picture word and 🪨 or 🍬; later sessions start with a choice, 📖 the lesson again or ▶️ play. Keyboard and screen-reader users skip a letter with a hidden "Fatto" button (not scored). Rules: [docs/architecture.md](docs/architecture.md#games-scrivi-col-dito-dura-o-dolce-s26). Since S18 every clip is real Italian audio (Azure: Isabella HD for the letter syllables, vowels and spoken phrases, because it rolls the R, each letter take picked by the parents; Palmira for syllables from words; Palmira and Isabella alternating per session for words and sentences), about 19 MB for the ~1,000-word bank (S22b).
On first run the app downloads all clip files into the `parole-audio-v1` cache with a progress bar. It never uses browser speech synthesis (a unit test greps for it); a missing clip is logged in `missingClips`. When the word bank changes, run `pnpm audio:generate` (only new or changed clips are made; a unit test and `pnpm audio:check` fail if the manifest is stale), then `pnpm audio:review`. Mispronounced words get an override in `packages/content/data/it/pronunciation.json`. Human recordings are optional: [docs/recording-guide.md](docs/recording-guide.md). The speech tools live in `tools/audio` (`@parole/audio-tools`, Node only): Google and Azure TTS adapters over plain `fetch` plus a silent mock, SSML builders (word, slow, syllables, IPA letter sounds, sentence), and `pnpm audio:audition`, which needs keys in `tools/audio/.env` (see `.env.example`; never committed). How to run and judge the audition: [docs/audio-audition.md](docs/audio-audition.md); the chosen voices are in `tools/audio/config.json` (Azure: Isabella HD primary; `kindVoice` keeps words and sentences in Palmira, alternating with Isabella).

## Deploy

Live app: https://nethanelb.github.io/parole/ (parent app: https://nethanelb.github.io/parole/parents/).

- **CI** ([.github/workflows/ci.yml](.github/workflows/ci.yml)): on every pull request and every push to a branch other than `main`, runs `pnpm check`, installs Playwright Chromium and runs `pnpm e2e`. If it fails, the Playwright report and traces are uploaded as the `playwright-report` artifact.
- **Deploy** ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)): on every push to `main` (or by hand from the Actions tab), runs the same checks, builds the child app with `BASE_PATH=/parole/` and the parent app with `BASE_PATH=/parole/parents/`, puts them together in `site/` (child at the root, parent in `site/parents/`) and publishes it to GitHub Pages.
- GitHub Pages is set to "GitHub Actions" as its source (done once with `gh api -X POST repos/Nethanelb/parole/pages -f build_type=workflow`).

## Status

**v0.1.0 (M1):** 13 games (14 since S22g), fully offline on her Android phone, no backend yet. The version shows in the parent area ("📱 This device") and comes from `apps/child/package.json`. Next: M1.5 (a smarter, notebook-led progression and more games) and M2 (sync and the parent dashboard); see [docs/TRACKER.md](docs/TRACKER.md).

Child app shell, PWA and design system in place (S02), checked by CI and deployed to GitHub Pages on every merge (S03). Content packs (S04–S05), core progress and session builder (S06–S07) the child's offline data layer (S08) and the audio player with placeholder clips (S09) are done. The game framework (S10) is in: home menu by track, session runner with the confidence rules, meet round and calm corner, proven with a demo game that only exists in dev and test builds. The first 3 games (S11) are live: Quale parola? (ascolto), Che lettera? (lettere) and Costruisci la parola (sillabe); they show from stage `m-p-l` / `s-t-n`. S12 added Fai rima and Batti le sillabe (ascolto) and b d p q (lettere, from `r-d-f-v-b`), which plays its own letter items (`itemsFrom: 'custom'`) instead of words. S13 completed the 9 ported games: Dettato magico (parole, from `m-p-l`), Una o due? (parole, from `doubles`) and Leggi e trova (frasi, from `c-g-hard`), which plays the pack's sentences she can read at her stage. S14 added the first new games: Il suono della lettera (lettere, from the first stage `vowels`; letter *sounds*, covers the vowels, previews the next stage's letters through a meet round) and Il robot parla (ascolto, from `m-p-l`; a word said sound by sound, pick the picture). S15 brought the total to 13 games: Il treno delle sillabe (sillabe, from `m-p-l`; hook a vowel carriage onto a consonant engine, or read a syllable and pick its sound; previews the next stage's consonant) and Separa le parole (frasi, from `c-g-hard`; tap the gaps to put the spaces back into a run-together sentence). S16 added her word album (📒 on home: a sticker per word she has met, gold when mastered, never a score) and a local parent area at `#/parent` (hold 3 s + a sum in words; English): class stage, progress, practice mix, notebook words typed by hand, device info and calm tips. **Parents: set her class stage there first**, since a new phone starts at the vowels. S17 added the speech tools (`tools/audio`: Google/Azure TTS adapters, SSML builders, `pnpm audio:audition`); the parents picked Azure voices Palmira (primary) and Isabella (second voice for words and sentences).

Parole is a practice aid, not a diagnosis or treatment.
