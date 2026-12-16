# Parole build tracker

> **Every Claude Code session starts here.** Read this file, then open **only** the session file marked `NEXT`.
> Don't read docs/PLAN.md in full unless the session file tells you to: each session file already holds what it needs.

## Status

| Field | Value |
|---|---|
| Current milestone | M1: playable offline on her Android phone |
| Next session | **S19b** (WIP: phone check continues, then the v0.1.0 release) |
| Live app | https://nethanelb.github.io/parole/ (deploys on every merge to `main`) |
| Repo | https://github.com/Nethanelb/parole |
| Blockers | none (825 clips wait for a listen in `pnpm audio:review`: not blocking) |

Legend: `TODO` · `NEXT` · `WIP` · `DONE` · `BLOCKED`

## Session protocol

**Start**
1. Read `CLAUDE.md` (loaded automatically), this file, and the `NEXT` session file.
2. `git checkout main && git pull`, then `git checkout -b sNN-short-name`.
3. Read only the files the session lists under "Read first". Don't explore the whole repo.

**During**
- Do only what the session file covers. If you find work for later, add it to "Follow-ups" below instead of doing it.
- If the session gets too big, stop at a clean point, mark it `WIP` and write what's left in the handoff.

**End**
1. Run `pnpm check` (lint, typecheck, unit tests) and any e2e the session names. All must pass.
2. Update this file: the session's status, the next `NEXT`, one row in the session log, and handoff notes (decisions, gotchas, anything the next session must know). Keep the notes under 5 lines.
3. Commit (conventional commits), push the branch and open a PR. Wait for the green `ci` check (`gh pr checks <N> --watch`), then merge it yourself with `gh pr merge <N> --squash --delete-branch`. Never merge a red or pending check: fix it first. After the merge, watch the `deploy` run (`gh run watch`) and open the live URL to confirm it. If the deploy fails, say so and fix it in a follow-up PR.
4. **Write the next prompt.** Replace the block under "Next prompt" below with a ready-to-paste prompt for the following session, using the template there. Fill in:
   - anything the user must do first (merge this PR, add keys, etc.);
   - anything the next session must know that isn't in its file.

   If two sessions can run in parallel, write one prompt for each.
5. **End your final chat message with that same prompt in a code block**, preceded by one line saying what the user must do before pasting it (usually just "Open a new session and paste:"; name any manual step, such as adding keys, if there is one).

## Next prompt

<!-- Rewritten by each session at its end. Template:
Continue the Parole build. Read docs/TRACKER.md and follow its session protocol.
Do session SNN (<title>): docs/sessions/SNN-<file>.md.
Context from the last session: <1-3 lines, or "none">.
Before you finish: update the tracker, open the PR, merge it when CI is green, and give me the next prompt.
-->

```
Continue the Parole build. Read docs/TRACKER.md and follow its session protocol.
Continue session S19b (Phone check and the v0.1.0 release): docs/sessions/S19b-phone-check-release.md.
Context from the last session: round 1 of the phone check fixed 14 problems (see the "Problems found" table in docs/manual-test-checklist.md) and my 26 picked takes are in the app (O/U letter syllables, PANE/APE/PAPÀ for Il robot parla). I updated the app ("Aggiorna", download bar finished online) and retested. Round 2 results: <paste the new "Problems found" rows, or "all fine up to section N">.
Before you finish: update the tracker, open the PR, merge it when CI is green, and give me the next prompt.
```

## Sessions

### M1: playable offline, no backend
| # | Session | Status |
|---|---|---|
| S01 | [Monorepo scaffold and tooling](sessions/S01-scaffold.md) | DONE |
| S02 | [Child app shell, PWA, design system](sessions/S02-child-shell-pwa.md) | DONE |
| S03 | [CI/CD and GitHub Pages](sessions/S03-ci-deploy.md) | DONE |
| S04 | [Content schemas and prototype content](sessions/S04-content-schemas.md) | DONE |
| S05 | [Curriculum map and word bank to about 150 words](sessions/S05-curriculum-wordbank.md) | DONE |
| S06 | [Core: language config, progress, weighting](sessions/S06-core-progress.md) | DONE |
| S07 | [Core: session builder (mix and confidence rules)](sessions/S07-core-session-builder.md) | DONE |
| S08 | [Child data layer (Dexie)](sessions/S08-data-layer.md) | DONE |
| S09 | [Audio player and manifest](sessions/S09-audio-player.md) | DONE |
| S10 | [Game framework, session runner, home, calm corner, meet round](sessions/S10-game-framework.md) | DONE |
| S11 | [Games: Quale parola, Che lettera, Costruisci la parola](sessions/S11-games-a.md) | DONE |
| S12 | [Games: Fai rima, Batti le sillabe, b d p q](sessions/S12-games-b.md) | DONE |
| S13 | [Games: Dettato, Una o due, Leggi e trova](sessions/S13-games-c.md) | DONE |
| S14 | [New: Il suono della lettera, Il robot parla](sessions/S14-games-new-a.md) | DONE |
| S15 | [New: Il treno delle sillabe, Separa le parole](sessions/S15-games-new-b.md) | DONE |
| S16 | [Word album, parent gate, local parent view](sessions/S16-album-parent-local.md) | DONE |
| S17 | [Audio tools: TTS adapters and audition](sessions/S17-audio-audition.md) | DONE |
| S18 | [Audio: generate, review page, real clips](sessions/S18-audio-generate.md) | DONE |
| S18b | [Progression: harder as she gets better](sessions/S18b-progression.md) | DONE |
| S18c | [Measure, focus where she needs it, don't reward memory](sessions/S18c-adaptive-focus.md) | DONE |
| S19 | [Her phone: install, checklist, M1 release](sessions/S19-m1-release.md) | DONE (phone run + tag moved to S19b) |
| S19b | [Phone check and the v0.1.0 release](sessions/S19b-phone-check-release.md) | WIP (round 1 fixed and takes applied: retest) |

### M1.5: notebook-led progression, then game pack 2
Based on [the grade 1 research report](research/italian-grade1-progression.md). S25–S27 can overlap with M2.
| # | Session | Status |
|---|---|---|
| S20 | [Units and their prerequisites (the class's own order)](sessions/S20-units-graph.md) | TODO |
| S21 | [Strict mastery and spaced review](sessions/S21-mastery-review.md) | TODO |
| S22 | [Two frontiers and the gap](sessions/S22-frontiers-gap.md) | TODO |
| S23 | [Voicing and mirror confusions](sessions/S23-confusions.md) | TODO |
| S24 | [Fluency, daily dose, every game reads and spells](sessions/S24-fluency-dose.md) | TODO |
| S25 | [Games: Scatole dei suoni, Vero o falso?](sessions/S25-games-scatole-vero.md) | TODO |
| S26 | [Games: Scrivi col dito, Dura o dolce?](sessions/S26-games-scrivi-dura.md) | TODO |
| S27 | [Games: Cambia una lettera, Parole buffe](sessions/S27-games-cambia-buffe.md) | TODO |

### M2: backend, sync, notebook photos, dashboard
| # | Session | Status |
|---|---|---|
| S28 | [Supabase project and schema](sessions/S28-supabase-schema.md) | TODO |
| S29 | [Edge functions: `/pair` and `/sync`](sessions/S29-pair-sync.md) | TODO |
| S30 | [Client sync in the child app](sessions/S30-client-sync.md) | TODO |
| S31 | [Parent dashboard shell, login, keep-alive](sessions/S31-dashboard-shell.md) | TODO |
| S32 | [Notebook photo pipeline (server)](sessions/S32-notebook-pipeline.md) | TODO |
| S33 | [Dashboard: notebook review, school frontier, mix](sessions/S33-dashboard-notebook.md) | TODO |
| S34 | [Dashboard: progress, export, delete](sessions/S34-dashboard-progress.md) | TODO |

### M3, M4
Outlined in [sessions/LATER.md](sessions/LATER.md) (S35–S39). Split into detailed files when M2 is done.

## Session log
| Date | Session | Result | PR |
|---|---|---|---|
| 2026-12-14 | S00 | Repo created; CLAUDE.md, plan, tracker and session files written | n/a |
| 2026-12-14 | S01 | pnpm monorepo, 4 packages, Biome, Vitest, dep guard, prototype saved, architecture + ADRs; also committed the S00 docs | #1 |
| 2026-12-14 | S02 | Design system (tokens, Andika, 4 components), child PWA shell with hash router, i18n, update banner, offline Playwright test; parent placeholder | #2 |
| 2026-12-14 | S03 | `ci.yml` (PRs + non-main pushes; also `workflow_call`), `deploy.yml` (checks → build both apps → Pages), Pages enabled, README Deploy section + badge | #3 |
| 2026-12-14 | S05 | 12-stage `curriculum.json`, `computeStage` (`src/stage.ts`), bank 67 → 149 words (≥10 per stage 2–11), 16 pairs, 15 rhyme groups, 16 doubles, 23 sentences (≥2 per stage 4–11), `content:stages`, `content:review` → `docs/review/word-bank-it.md` | #5 |
| 2026-12-15 | S06 | `core`: `types.ts` (Attempt, ids), `rng.ts` (mulberry32), `lang.ts` (replaces `letters.ts`), `progress.ts` (fold + `applyAttempt`, preview grace, stars, new words per week), `adaptive.ts` (weight with error aging); unit tests for each | #6 |
| 2026-12-15 | S07 | `core`: `curriculum.ts` (`SessionPack`, `CurriculumPosition`, current/preview/review pools), `session.ts` (`buildSession`, one exported function per rule), `adjust.ts` (`adjustAfterMiss`); simulated 200-session tests; architecture "How sessions are built" | #7 |
| 2026-12-15 | S08 | `apps/child/src/data/`: Dexie `parole` v1 (5 stores), `attemptsRepo` (log row + snapshot in one tx), `progressRepo` (rebuild when stale), typed `settingsRepo`, `requestPersistence`, `getActivePack`, `missingClipsRepo`; fake-indexeddb tests incl. 1,000 attempts and a test-only v2 upgrade; `pnpm deps` now blocks Dexie imports outside `data/` | #8 |
| 2026-12-15 | S09 | `core/clips.ts` (clip ids, `requiredClips`), `audioManifestSchema`, `audio-assets` manifest (629 ids → one 1.3 KB silent MP3) + `pnpm audio:placeholders`, Vite copy to `audio/`, child `player` (pool, missing log + `clip-missing` event), first-run preload with progress bar, no-speech grep test, offline audio e2e | #9 |
| 2026-12-15 | S10 | `games/types.ts` (`ChildGame`, `Round`), registry + `gamesForTrack`, `PlayScreen` + `SessionRunner` (dots, hint/retry, attempt at first answer, `adjustAfterMiss`, calm offer, end screen), `MeetRound`, `Calm`, home by track, dev/test-only demo game; core `sessionWentBadly`, 3 calm clips; `pnpm deps` bans data/audio imports in games; e2e session + calm offline; architecture "Adding a game" | #10 |
| 2026-12-15 | S11 | `quale-parola`, `che-lettera`, `costruisci-parola` (round.ts + View + index, unit tests), `games/shared.ts`, `ui` `<Slots>`/`<Tiles>`, `Round.hintParams`/`hintClipIds` in the runner, test-only `data-answer`; e2e `games/*.spec.ts` via `playSession` + `expectNoRed` | #11 |
| 2026-12-15 | S12 | `fai-rima`, `batti-sillabe` (👏 per syllable), `bdpq` (custom letter items `see:b`/`hear:b`); core `GameDef.itemsFrom` + `sessionLength`, `CustomItem`, `buildCustomSession` (sure wins, weights, alternating kinds); `adjustAfterMiss(…, candidates)`; `Round.winClipIds`/`autoPlay`/`revealNote`, `ChildGame.findItem`; e2e for all 3 | #12 |
| 2026-12-15 | S13 | `dettato` (letter tiles + confusable distractors, ⌫ undo, wrong spelling → `wrongChoice`), `una-o-due` (word game over `relations.doubles`), `leggi-trova` (custom sentence items, alternating word colours, no auto-play); core `reachedItems` (custom items with a stage wait for her stage); `--alt` token; e2e for all 3 (9 ported games) | #13 |
| 2026-12-15 | S14 | `suono-lettera` (letter sounds, from `vowels`, previews next-stage letters via meet), `robot-parla` (sound-by-sound blending, pictures only); core `isSimplyDecodable` + `complexSpellings` in the language config, `previewItems`, `addCustomPreview`; letter sounds for c g q; runner `ClipRef` sequences (`playSequence`) and `MeetCard`/`meetCard`; e2e for both (11 games) | #14 |
| 2026-12-15 | S15 | `treno-sillabe` (open syllables at their stage, `build`/`read` kinds alternate, previews next consonant via meet with the syllable family), `separa-parole` (2-5-word sentences without apostrophes, 56 px gap buttons, Fatto, hint arrow); core `openSyllables`/`plainVowels`, `requiredClips` adds every open syllable (653 clips), `noOpenSyllables` in the language config; e2e for both (13 games) | #15 |
| 2026-12-15 | S16 | Word album (`#/album`, 📒 on home: met/learning/mastered stickers, "Nuovo!", pack words only), parent gate (hold 3 s + sum in English words), local parent view (`#/parent`, English `en.json`): class stage, progress per skill + tricky words + pairs + this week, linked mix sliders with presets, notebook words (`localWords` + `wrote` → hard), device, calm tips; `window.__parole.plan` test hook; e2e `parent.spec.ts` | #16 |
| 2026-12-15 | S17 (WIP) | `tools/audio` (`@parole/audio-tools`): `TtsAdapter` + Google (`text:synthesize`, MP3 24 kHz) / Azure (`cognitiveservices/v1`, 24 kHz mono MP3) / mock adapters over plain `fetch`, keys in headers + `redact`; `ssml.ts` (word, slow 70%, syllables 400 ms, IPA phoneme, sentence); `pnpm audio:audition` (20 items → per-voice MP3s + `index.html` grid with notes/pick in localStorage); `.env.example`, `config.json` (voice: null), `docs/audio-audition.md`. Built with the mock: no keys yet | #17 |
| 2026-12-15 | S17 | Real Azure audition (Sweden Central; West Europe refused new resources): 12 Italian voices × 20 items. Live fixes with tests: Azure reads `rate="70%"` as +70% → `azureRates` rewrites to signed `-30%` (clamped −50…+100); letter sounds were 0.1–0.3 s blips → `phoneme()` at 50% + IPA length mark (`mː`). Parents chose **Palmira** (primary) + **Isabella** (words and sentences) → `config.json`; S18 file updated for two voices | #18 |
| 2026-12-15 | S18 | `pnpm audio:generate` (825 Azure files = 653 clips + 172 Isabella variants, 4.7 MB; hash skip, retries, `human/` override, `pronunciation.json`), `mp3.ts` (frame reader: durations + trailing-silence trim, no ffmpeg), `mstts:silence`, `pnpm audio:review` (local page, keys A/F/Space), `pnpm audio:check` in `check` (fails up to `doubles`), manifest `variants` + player `nextVoice()` per session, placeholders removed, optional recording guide + checklist + `audio:import`; e2e waits for the full download, timeout 90 s | #20 |
| 2026-12-15 | S18 fixes | Parent phone test: letter sounds 50% → **75% base, speeding up per letter** (core `speed.ts`: 2 right → 88%, 4 → 100%, a recent miss → 75%; 🐢 and hints always 75%; `sound-mid`/`sound-fast` clips, 865 files); **capitals by default** (`letterCase` setting + parent "Letters" card, CSS `text-transform`, b d p q stays lower case); parent **test mode** (nothing stored, "Prova" badge) and **clear practice history**; S18b written | #21 |
| 2026-12-15 | S18 fixes 2 | Phone test round 2: vowel sounds said plainly (the `aː` length mark sounded "a-a"), consonants with a light vowel like French phonics ("le", `lə`: a held `lː` sounded "il"); a new letter's meet card says "L … lama" (`MeetCard.clips.after`); S18b now built around the parents' learn → play → check → move-on loop; S18c written (time/tries stats, focus on weak letters, don't count picture memory as learning) | #22 |
| 2026-12-15 | S18b | Rules table agreed first. Core `progression.ts`: `itemLevel` (1/2/3 at 2 and 4 right, a recent miss −1), `playPosition` (class stage = floor, setting `unlocked` moves her ahead), `checkReady`/`buildCheck`/`checkPassed` (≥ 80% of a game's step items mastered → 5-round "Sfida", ≤ 1 miss unlocks the next stage), `growPreview`, `meetNewCurrent` (`meetNew`); runner `level` in `RoundContext` + lower case at level 3; 6 games harder per level; parent: her step + set back, level per game; e2e `progression.spec.ts` (vowels → check → M P L) | #23 |
| 2026-12-15 | S18c | Stats and need rules agreed first. Core: `Attempt.tries`/`pictureShown`, "remembered" (right < 30 min after a miss: star only), `itemNeed` (errors + extra tries + slowness vs her median + staleness, ×0.5 solid) drives session draws, `byConfusion` look-alikes, `focusItems`, `hidePicture` + least-practised-first checks, `Progress.shape`. App: attempt saved on win/leave with tries, 8 games hide pictures in level ≥ 2 checks, rotating example words (meet + Suono hint), Treno carriages shuffled, parent "How she is learning" card (per letter, week by week, focus); e2e `focus.spec.ts` | #24 |
| 2026-12-15 | S18 fixes 3 | Phone test: consonant sounds said "pa"/"la" (`Cə`, Italian has no schwa). Candidates checked with Azure speech-to-text + loudness envelope: stops back to IPA alone (P as confirmed in #21), held sounds m n l r s f v as `lll` (one smooth sound, no vowel heard). 45 clips remade; evidence in `docs/audio-letter-sounds.md`; parents confirm on a listening page | #25 |
| 2026-12-15 | S18 fixes 4 | Parents: B D G Z L R V still wrong after 2 rounds of sounds cut from Palmira's words (viseme timings lag ~50 ms; then measured cuts). One voice only, so these 7 are now said by syllables: content `bySyllables` ("ba be bi", G "ga go gu"), Il suono della lettera plays them (meet: first syllable + all three to tap), Il robot parla says such words syllable by syllable. Found Palmira reading 9 lone syllables as letter names (ra → "erre-a"): IPA overrides in `pronunciation.json`, 9 clips remade (manifest v12). Parents confirm on the listening page | #26 |
| 2026-12-15 | S18 fixes 5 | Parents: R still not rolled (Palmira: one tap even in "rana"), "vi" like "fi". 8 voices heard: Isabella HD best R. `tools/audio` config `kindVoice` (per-kind primary voice): letters, syllables, UI → Isabella HD; words, sentences stay Palmira + Isabella. 221 clips remade, overlong HD takes regenerated (manifest v16+). Parents re-check on the listening page | #26 |
| 2026-12-15 | S18 fixes 6 | Isabella HD adds a vowel to lone consonants (P "pe", S "se-se"): every consonant `bySyllables` (core `requiredClips` + audio-assets stages include them; `que` added), robot always by syllables. New `pnpm audio:takes` / `audio:pick` (tools/audio `takes.ts`): several takes per clip, parents pick by ear, picked takes are kept. Takes for R G L, the 8 new families and A O on the listening page | #26 |
| 2026-12-15 | S18 fixes 7 | Parents picked all 45 letter-syllable takes + vowels A O by ear (3 rounds; `audio:takes --lang-tag`, IPA for go pe co). Word syllables back to Palmira (`kindVoice.syllable`, new `letterSyllableVoice`); robot plays the word's `syl` clip (one voice per word). e2e 25/25 | #26 |
| 2026-12-16 | S19 fixes | Parents: test mode now shows all 13 games (a game she hasn't reached plays at its own first stage); progress towards the next level: core `stepProgress`, a bar per game on her home screen (no numbers, never moves backwards: setting `homeBars`), "Prossima tappa: … 🎁 n giochi nuovi", ⭐ "Sfida!" when ready; parent "📈 Next level" card with real counts; e2e `levels.spec.ts`; checklist updated | #30 |
| 2026-12-16 | S19 | `docs/manual-test-checklist.md` (8 sections: install, parent area, all 13 games offline, letter syllables + S18c hints/Sfida/parent card, comfort, real setup, she plays, update banner), "Pa" icon (blue P, pink a; maskable safe zone), version `0.1.0 (date, commit)` from `apps/child/package.json`, README "For parents" (install, class stage, notebook words), research report → `docs/research/`, M1.5 (S20–S27) and M2 (S28–S34) session files, LATER.md = M3/M4 | #28 |
| 2026-12-16 | S19b (part 3) | Parents' 26 picks applied (manifest v153): O/U syllables join `bySyllables` for m n s z f v b d p l r (T: tu only, no TO take was right), so meet rows and rounds use them; per-clip `voice` in `pronunciation.json` (11 syllables kept in Palmira, PANE/PAPÀ syl in Isabella HD, APE syl IPA in Palmira). Every clip verified byte-equal to its take; a fresh generate changes nothing | S19b |
| 2026-12-16 | S19b (part 2) | Parents' phone round 1 (14 problems, `manual-test-checklist.md`): an item met **or answered** is never new again (core `hasMet` + `GameDef.sameAs`: Il treno's `build:`/`read:` share one meet); test mode keeps its answers in memory until turned off; hints show 👂 + `Round.hintShow` (picture / syllables), the sentence only for screen readers, and every miss replays the hint; a round moves on only after the win sound; Fai rima says only the picked word; Batti le sillabe first-time demo (`ChildGame.HowTo`, setting `howToSeen`); Costruisci ⌫; 🐢 slows sentences (`slowRate`, player `rate`); letter examples skip other first sounds (`notLetterSoundStarts`: uovo, gelato…); Il suono della lettera says "pe … pera" and meets P with syllable rows (parents' design); b d p q = first letter of a picture word / "ba … banana" (`word:`/`hear:` items, no letter names) | S19b |
| 2026-12-16 | S19b (part 1) | Phone check: **no sound at all in airplane mode** (blocking). #29 changed clip URLs (`?v=hash`) without a manifest version bump, and the download marker held only the version, so updated phones skipped the download and the hashed URLs were never cached. The marker now stores a fingerprint of the URL list (`fingerprint` in `preload.ts`); old markers have none, so the download runs again on the next online open. `waitForOfflineReady` now requires the hashed URLs; new e2e (fails on the old code). Checklist section 8: check sound offline after an update | S19b |
| 2026-12-16 | S19 fix | Parents still heard "a-a" and "pia": **no clip fix since the first install had reached the device**. Clips were cached by path and the download skipped cached paths, so remade clips never replaced the old takes. Clip URLs now carry the file hash (`clipUrl` → `…/pa.mp3?v=…`), `pruneStale` drops cached clips the manifest no longer uses (`/clips/` only). Pictures audited: 18 words showed something a child names differently (olio 🫒 = oliva, mora 🫐, noce 🌰, chiodo 🔩, ghiro 🐿️, righe 📏, regina 👸, camicia 👕…): lana → 🧶, the rest have no picture now (validation allows `""`), 2 sentence pictures fixed; `pictures.test.ts` guards them | fix |
| 2026-12-14 | S04 | Zod schemas (`schema.ts`), `data/it/*.json` from the prototype (67 words, 8 pairs, 7 rhyme groups, 9 doubles, 12 sentences, 21 letters), `loadLanguage`, `validatePack`, `pnpm content:check` in `check`, content guide | #4 |

## Handoff notes (latest first)
- S19b part 3: picks are applied (see `docs/audio-letter-sounds.md`); the note below is how it was done, for next time.
- S19b takes (files in git-ignored `tools/audio/takes/`, made 2026-12-16): o/u syllables were made with o/u added to `letters.json` `bySyllables` (m n s z f v b d p t l r), so to apply picks: add them there, `pnpm audio:generate` (new HD genHash), then `pnpm audio:pick id=n,…`; a row marked "none" stays out of `bySyllables`. Word syl takes: 1 = Palmira with a per-syllable IPA `ssml` override in `pronunciation.json` (`<phoneme alphabet="ipa" ph="pa">pa</phoneme><break time="400ms"/>…`, papà's 2nd = `ˈpa`), 2–3 = Isabella HD (`kindVoice.word` switched, `--lang-tag`): add the matching override or voice before picking so `genHash` matches.
- S19b part 2: hints are visual (`hintShow`); never put a sentence the child must read on screen. Waiting on the parents' ear: pane/ape/papà `syl` clips (Palmira is deterministic, so new takes need other SSML: IPA per syllable or Isabella HD) and HD takes for the o/u syllables (po pu mo mu…); add them to `letters.json` `bySyllables` only once picked, then the meet rows and rounds use them automatically.
- S19b: the audio download is skipped only when both the manifest version **and** the URL fingerprint match (`audioPreloaded.urls`). Any change to `clipUrl` is then safe without a version bump. After the fix deploys, her phone must open the app **online** once and wait for the download bar before going offline.
- S19 fixes: home bars are a child-only view kept monotonic per game and step (`homeBars` setting, reset by "Clear practice history"); the parent card shows the real, possibly lower, count. When S21 changes mastery, `stepProgress` and both views follow `checkReady`. Test mode bypasses stage gating only in `Home` and `loadSession`.
- S19 fix: when the parents hear an old sound, first check the phone took the update ("Aggiorna") and finished the download online; clip files in git are the picked takes. Words may have `emoji: ""` (no fitting picture): they stay out of picture games and meet cards show no picture. Pictures the parents doubt go to `MISLEADING` in `packages/content/src/pictures.test.ts`.
- S19: the phone run and the `v0.1.0` tag need the parents with the phone, so they moved to S19b. The version line is `apps/child/package.json` `version` + build date + commit (`vite.config.ts`): bump the package version at each release. Icons: `pnpm --filter child icons` (Android draws the splash from the 512 icon + cream `background_color`).
- S19: the research report lives in git at `docs/research/italian-grade1-progression.md` (the user's `reports/` is excluded locally via `.git/info/exclude`). M1.5 now starts with progression (S20–S24) before the new games; Leitner moved from M3 to S21. Every S20–S24 file starts with a "rules table first" step agreed with the user, as S18b/S18c did.
- S18 fixes 6: picked takes (review `ok`) must never be regenerated with `--force`; `--only` is a prefix (`it/syllable/pa` also matches `pal`, `pà`). Letter `sound` clips of consonants are still generated but no game plays them now.
- S18 fixes 5: the primary voice is now Isabella HD (letters, syllables, UI); `kindVoice` keeps words/sentences in Palmira. HD takes are random and can add sounds to tiny inputs: after any regeneration compare lengths with the old manifest and re-run `--only <id> --force` on outliers (see `docs/audio-letter-sounds.md`).
- S18 fixes 4: letters the voice can't say alone carry `bySyllables` in letters.json; games read it via `syllableLetters(pack)` (`games/shared.ts`). Don't try more single-sound cuts for B D G Z L R V (see `docs/audio-letter-sounds.md`). Any new syllable clip: check its visemes (plain text can come out as letter names) and add an IPA override if so.
- S18 fixes 3: letter sounds are per kind (`HOLDABLE_SOUNDS` in `clip-ssml.ts`): stops = IPA alone, held = IPA ×3, vowels = text. Two blind one-rule fixes broke letters before: any change goes through a listening page and the speech-to-text check in `docs/audio-letter-sounds.md`. Robot parla blends these sounds too.
- S18c: attempts are now saved when the round is **won** (with `tries`), or on unmount via a `useLayoutEffect` cleanup (a plain `useEffect` wasn't registered yet when tests unmounted). `Progress.shape` (`PROGRESS_SHAPE` = 2) forces a snapshot rebuild when its fields change: bump it whenever `Progress` changes shape. Test helpers space attempts 1 h apart (core) so a hit after a miss isn't "remembered"; use explicit `ts` for close answers.
- S18c: "remembered" answers count nowhere but stars and `remembered` (not skill totals, pairs or levels). The need score uses the game's `skill` (`GameDef.skill`, already on every `ChildGame`) and `now` from PlayScreen. Italian has one look-alike per letter, so `byConfusion` only matters for languages with more (tests add d/p). The meet card only rotates on a re-meet (rare); the visible rotation is the Suono hint ("come all'inizio di lupo"). Parents asked (mid-session) about history over time: the full log is kept; the card shows a week-by-week table.
- S18b: the check is per game (`checkReady` over `stepItems(game.eligible(words), stage)`), the unlock is global (`unlocked`). A failed check sets `checkWait[gameId]`; any finished normal session of that game clears it. Role `check` is a new `AttemptRole` (scored normally). The child word is **"Sfida"** ("Prova" = parents' test mode). S18c's "check rounds without the picture" can key off `PlannedRound.role === 'check'`; the runner only knows `check` as a prop today.
- S18b: fixed a PlayScreen race: after "Ancora!" the new runner briefly mounted with the *previous* plan (state is now tagged with its session number). e2e on this machine: don't run `--repeat-each` with several workers (each test downloads 865 clips; everything times out).
- S18b: levels are per item (not per game) and fixed for a session (`props.progress` at start). Lower case = `data-round-case="lower"` on `main.session` (CSS, ids unchanged); che-lettera choices are now lower-case text (CSS capitalises them), so they follow `letterCase`. `buildSession` adds meets for unmet current items only with `meetNew: true` (old tests describe preview rules without it).
- S18 fixes 2: letter sounds are now vowel = plain text, consonant = IPA `Cə` (text "Ce" as fallback), at 75/88/100%. Robot parla blends these sounds too ("me-a-ne-o"): if the parents find that confusing, give Robot parla its own held sounds. Not yet confirmed by ear on the phone.
- S18 fixes (parent testing, 2026-12-15): parents want **capitals first** (Italian grade 1, stampato maiuscolo), lower case later as a difficulty step: S18b. Capitals are CSS only (`:root[data-case=upper] main:not(.parent)`, buttons need `text-transform: inherit`), so ids, answers and audio don't change. Letter sounds: 50% made L sound like an English "i"; parents want 75% that speeds up as she learns (done, `adaptClipId` in PlayScreen, fixed per session). Test mode / clear history live in the parent "Trying the games yourself" card. Listening page for the letter-sound candidates: https://claude.ai/artifact/Y5HVvRnzxCW4Rq22yiZ3ui (private).
- S18: all 825 clips are `pending` review (`pnpm audio:review` → http://127.0.0.1:4310/; decisions go into `manifest.json`: commit it). Listen first to the **stop letter sounds** (b c d g p q t: IPA at 50%, may sound like "bi"/"pi") and `syl` clips. Fix a word with `packages/content/data/it/pronunciation.json`, then `pnpm audio:generate` remakes only that clip. Isabella variants exist for word `normal` and sentences only; `slow`/`syl`, letters, UI stay Palmira (decided: teaching aids, like hints).
- S18: Azure trims padding for single words via `mstts:silence` (50/100 ms) but **ignores it for phrases** (still ~1.9 s): `trimTrailingSilence` cuts trailing MP3 frames below `global_gain` 145 (Azure noise floor ~120–139). Clip files are ASCII (`papà` → `pap_u00e0`, `clipFile`). Voice alternation: PlayScreen calls `player.nextVoice()` per session; flagged variants are skipped.
- S18: e2e `waitForOfflineReady` now waits until every manifest file (variants too) is cached (the old `_silence.mp3` check never waited: a Promise is truthy); Playwright `timeout` is 90 s (real clips + 825-file download per test). No ffmpeg on this machine: `audio:import` is untested live (args are unit-tested).
- S17 (done): voice = Azure `it-IT-PalmiraNeural` (primary: UI, hints, praise, letter sounds), `altVoices: [it-IT-IsabellaNeural]` for `altVoiceKinds: [word, sentence]` (parents want her to hear 2 speakers). S18 must add per-voice variants to the manifest + player alternation (step 5 of its file). Azure region `swedencentral` (in `.env` and `config.json`). Azure pads short clips with silence to ~1.9 s: trim it in S18 if it delays games. Parents approved Palmira's letter sounds (2026-12-15): no human recordings for now; keep the `human/` override in S18 so they can be added later.
- S17 (WIP): no keys existed, so only the mock was run (grid checked in Chromium). To finish: put keys in `tools/audio/.env`, run `pnpm audio:audition`, check Google/Azure accept the SSML (Azure needs `<voice>`: `azureSsml`; the region is validated because it goes in the URL), listen with an Italian speaker, write vendor + voice in `tools/audio/config.json` and here. Fix any adapter surprise with a unit test (tests use a fake `fetch`).
- S17: `pickVoices` defaults to ≤ 4 per vendor (Google Neural2/Wavenet, Azure `VoiceType: Neural`; female first); `--voices`/`--all`/`--force`/`--mock`. Re-runs reuse existing MP3s. Letter sounds use `<phoneme alphabet="ipa">` with a fallback text (`mmm`, `sss`): if no voice honours IPA, plan human recordings for letter sounds before S18. `tools/audio` is in root `tsconfig` references and Vitest `projects` (explicitly, not `tools/*`, because `check-deps.mjs` sits there).
- S16: notebook words are `NotebookWord` (`Word` + `wrote`) in `localWords`; `getHardWords()` feeds `buildSession`'s `hard`. A notebook word is always `current` (or a sure win when the pool is tiny). They have no audio clips: the runner shows the word. The setting `parentPin` was dropped (gate has no PIN); `album` now means "ids at her last album visit".
- S16: album "mastered" is word-level (≥ 80% first try over ≥ 5 scored attempts), stricter than core's `isMastered` (2 ok, no recent error), on purpose: gold should feel earned. Time played is estimated from attempt gaps (≤ 5 min, + 20 s per stretch): attempts have no duration.
- S16: test builds expose `window.__parole.plan(gameId, seed)` (`session/testHooks.ts`); `e2e/helpers.ts` has `openParent` and `planSessions`. Files differing only in case break `tsc` on Windows (`album.ts` vs `Album.tsx`): logic lives in `stickers.ts` / `sum.ts`.
- S15: core ids kept (`treno-sillabe`, `separa-parole`; the S15 file said `syllable-train`/`split-words`). Treno items are `build:ma`/`read:ma` (S16's album must skip them: they have a `:`); a syllable's stage is content's `computeStage` (`ca` at `c-g-hard`, `ce` at `c-g-soft`, `z*` at `z-q`; `q` skipped via `noOpenSyllables`). Build rounds are a real choice (the syllable plays, she hooks the right carriage; only carriages taught by then), not free play. Read rounds: 🔊 n plays a sound, 👍 picks it; "Ascolta" plays all sounds in order.
- S15: Separa le parole reports her built sentence as the choice (`wrongChoice` = her spacing); the hint arrow marks the first missing gap, else her first extra one. Gaps are 56 px buttons overlapping 36 px-wide letters (they tiled wrong at narrower widths). Starts at `c-g-hard` (4 sentences), as Leggi e trova.
- S14: custom games with `allowsPreview: true` get at most 1 preview item per session from the nearest next stage (`addCustomPreview`), with a meet round if not met: they must define `meetCard` (registry test). S15's syllable train can use this for "the next stage's consonant as preview". Clip fields in `Round` accept `{ ids, gapMs }` sequences (`ClipRef`); the runner plays them through the player's `playSequence`.
- S14: `isSimplyDecodable` uses the language's `complexSpellings` regexes (Italian also excludes `z`, which is /ts/ or /dz/). Letter sounds: c /k/, g /ɡ/, q /kw/ (so c and q differ); h is silent and has no item. Suono-lettera options only use letters taught no later than the target letter (RoundContext has no position), so m has no N partner even at `s-t-n`.
- S14: core ids kept (`suono-lettera`, `robot-parla`; the S14 file said `letter-sound`/`blending`, which are the skills). Robot options show pictures only (no word), aria-label = word. S16's album must skip `sound:x` ids too (they have a `:`).
- S13: ids again follow core (`dettato`, `una-o-due`, `leggi-trova`; skill `double-letters`, not `doubles`). Una o due is a plain word game (`doubles[].correct` is a word id), so stages come free. Leggi e trova uses sentence `stage` (all tokens readable, stricter than "all `wordIds`") via core `reachedItems`, and starts at `c-g-hard` (only 2 sentences at `r-d-f-v-b`).
- S13: Dettato tiles are lower case (as the rest of the app; the prototype used capitals); slots shrink to 36 px so 8 fit a phone row (not tap targets). Leggi e trova's first-miss hint plays `ui/riprova` (`hintClipIds`) so the sentence isn't read out; alternate words use a new `--alt` teal token, not the vowel/consonant colours.
- For S14: custom sessions have no `meet` rounds, so "preview letter through meet" needs a core change; games only get `playClip` (no `playSequence`/gap), so Il robot parla needs a new `GameViewProps`/`Round` field. No vowel game was ever ported, so nothing to remove. S16's album must also skip sentence ids (`s001`, no `:`): show only ids that are pack words.
- S12: game ids follow core's Italian `GameId`s again (`fai-rima`, `batti-sillabe`, `bdpq`; the S12 file said `rhyme`/`count-syllables`). The runner now limits the after-2-misses easy item to the game's `eligible` ids (`candidates`), so word games never get letter items and vice versa; ineligible-word fallbacks in `buildRound` are now only defensive.
- S12: custom-item games: `itemsFrom: 'custom'`, `eligible` returns own items, `findItem`, `sessionLength` (bdpq = 8). Their item ids go into `progress.words` (no meets, so `newWordsMet` is untouched); S16's album must skip ids with a `:`. `bdpq` shows from `r-d-f-v-b` with all 4 letters (q isn't taught until `z-q`, as in the prototype); `see` rounds set `autoPlay: false`.
- S12: Fai rima starts at `s-t-n` (m-p-l has one rhyming word). Distractors skip words with the target's last 3 letters (limone/lezione both end in -one). Win clips: `winClipIds` (rhyme: both words; syllables: the `syl` clip).
- S11: game ids kept core's Italian `GameId`s (`quale-parola`, `che-lettera`, `costruisci-parola`; the S11 file said `minimal-pairs` etc.), skills `minimal-pairs`, `letter-confusion` (+ `pair`), `syllable-building`. Quale parola's target is the planned word (not rng), so meet/preview roles stay true; rng picks the pair.
- S11: `buildRound` must handle ineligible words (the runner's easy-word swap ignores `eligible`): each game falls back (any other picture / a same-kind letter, no `pair`). Che lettera only uses partners taught at or before the word's stage, so it starts at `s-t-n` (M/N).
- S11: e2e: `startOffline(page, context, stage)` + `playSession(page, /Title/, answer)`; `answer(correctId, wrongFirst)` reads `data-answer` (test builds only). `expectNoRed` ignores `.p-vow` (vowels are raspberry by design). Hints with values use `hintParams`; two-clip hints use `hintClipIds`.
- S10: a game = `ChildGame` in `src/games/<id>/` registered in `GAMES` (checklist in architecture.md "Adding a game"). Games get `{ round, onAnswer, playClip }` only; the runner plays `round.clipIds.prompt` at round start and owns 🔊/🐢, hints, reveal, recording and pacing. Games shake the wrong choice themselves on `'retry'`.
- S10: the default stage `vowels` has **no readable words**, so word games are hidden and sessions would be empty there; e2e sets the stage to `s-t-n` in IndexedDB (`e2e/helpers.ts` `setStage`). The live site shows no games until S11 (the demo is dev/test only: `pnpm e2e` builds with `--mode test`).
- S10: "went badly" = 3 first-try misses in a row or < 50% first-try right (`sessionWentBadly`, saved as setting `lastSessionStruggled`). Per-round reset in the runner is a `useLayoutEffect` on purpose (a plain effect let a fast tap see the previous round's tries). Component tests need `afterEach(cleanup)` (no Vitest globals).
- S09: games import `player` and `clip` (`../audio`, `@parole/core`): `await player.play(clip.word(id))` resolves `'played'|'missing'|'stopped'|'blocked'`; on `'missing'` show the word (a `clip-missing` window event also fires). `'blocked'` = no user tap yet: start audio from a tap. New spoken phrases go in `UI_CLIP_KEYS`, then run `pnpm audio:placeholders` (a unit test fails on a stale manifest). Home has a temporary 🔊 button (`data-audio` = last result) that the audio e2e uses: keep it or move the test when S10 rebuilds home.
- S09: the silent MP3 is hand-built (no encoder needed) and plays in Chromium. Unit tests that read files via `import.meta.url` need `// @vitest-environment node` (happy-dom's URL isn't `file:`).
- S08: import storage only from `src/data` (index.ts); `pnpm deps` fails on `dexie`/`data/db` imports elsewhere in the child app. Repos are singletons on `getDb()`; tests use `createXRepo(dbOnce())` from `src/data/testing.ts` (fresh fake `IDBFactory` each). For S09, use `missingClipsRepo.record(clipId)`; add new settings (e.g. "audio preloaded") to `Settings` + `DEFAULTS` in `settings.ts`.
- S08: snapshot is "fresh" when `progress.attempts === attempts.count()`; an attempt older than `lastAttemptTs` triggers a full fold. `settingsRepo.get('position')` defaults to the first stage (`vowels`, `setBy: 'auto'`). Dexie 4 opens a newer-version DB without error, so don't rely on that. Python on Windows writes CRLF: normalise with `sed -i 's/\r$//'`.
- S07: `length` counts **scored** rounds; `meet` rounds come on top (default mix → 6 or 7 rounds). The mix applies to the middle rounds (length − 2 sure wins) and is measured in items (a meet + its preview = 1 item). Mastered = `ok ≥ 2 && koRecent === 0` (`isMastered`). Without a `game`, rounds have no `gameId` (except `meet`): the runner must pick an `allowsPreview` game for `preview` rounds.
- S07: `buildSession` takes `hard?: ReadonlySet<string>` (notebook misspellings); `adjustAfterMiss` picks easy words from `progress` only (not game eligibility) and doesn't decide `lastSessionStruggled`: S10 must define "went badly" (e.g. a 3-miss streak or < 50% first try). Test helpers `testPack()` / `position()` are in `core/src/testing.ts`.
- S06: `isVowel(ch, cfg)` now takes a `LanguageRules` (any `LanguageConfig` fits); `letters.ts` is gone and Home passes `loadLanguage('it').language`. `Attempt` got an optional `pair` ("M/N", via `pairKey`) because confusion stats can't be derived from `wrongChoice` alone. `GameId`/`SkillId` unions are my guesses from the game list: adjust in S10–S15 if names change.
- S06: progress: `seen` counts meets, `appearances` doesn't; `koRecent` = errors with < 3 correct answers since (aged ones weigh 0.5 in `wordWeight`). Skill mastery is 0 with no data (check `recent.length`). Weeks are UTC ISO weeks. Test helper `attempt()` lives in `core/src/testing.ts` (not exported).
- S05: stage keys: letters, `ca`…`gu`, `ce`…`gi`, `che`…`ghi`, `gn` `gli` `sce` `sci` `qu`, plus `double` / `cluster` for two consonants in a row (nasal+consonant like fungo/dente counts as a cluster, so `clusters` is the biggest stage: teacher should confirm). `computeStage(word, curriculum, lang='it')`; Italian rules in `italianStageKeys`, other languages plug into `STAGE_KEYS`.
- S05: sentences now have a `stage` (computed from *all* tokens, incl. "il", "ha"; lone H is taught at `ch-gh`). Stages have optional `minWords` / `minSentences`, enforced by `validatePack`. `content:check` also fails if `docs/review/word-bank-it.md` is stale. `BASE_PACK_VERSION` = 2. 82 new words are `reviewed: false`; stages 2 (`m-p-l`) and 8 (`z-q`) sit at exactly 10 words.
- S04: union of prototype words = 50 BASE + 10 only in EM/MIN/RHY + 7 DBL correct spellings (palla, gatto, …) = 67; the 17 extras have `reviewed: false` (syllables are mine). `LessonPack` also carries `language` (the `LanguageConfig`), and `LanguageConfig` has `foreignLetters` (j k w x y). Confusable pairs and hint keys are lower case.
- S04: added `tsx` (root dev dep) to run TS scripts; pnpm asked about esbuild's build script, set `allowBuilds: esbuild: false` in `pnpm-workspace.yaml` (tsx works without it). `content` tsconfig has `rootDir: "."`, `resolveJsonModule`, and includes `data/**/*.json`; JSON is imported `with { type: 'json' }`.
- S03: `deploy.yml` reuses `ci.yml` via `workflow_call`, then builds into `site/` (child at root, parent in `site/parents/`). Actions pinned to majors checked on 2026-12-14 (checkout v7, pnpm/action-setup v6, setup-node v7, upload-artifact v7, upload-pages-artifact v5, deploy-pages v5). CI run takes ~4.5 min.
- S03: in Git Bash, `BASE_PATH=/parole/ …` gets rewritten to a Windows path (MSYS path conversion); set it from PowerShell instead. Sessions merge their own PRs once `ci` is green (user's decision, 2026-12-14). Branch protection on `main` was not set (optional, user's call).
- S02: pnpm's `minimumReleaseAge` policy rejects packages published in the last day; never add `minimumReleaseAgeExclude` (pnpm offered it for vite 8.4.3; pinned `vite ~8.4.2` instead). `@preact/preset-vite` needs `@babel/core` 7.x, not 8.
- S02: `core` got a small `isVowel(lang, letter)` in `letters.ts`; S06 should fold it into the language config. `ColoredWord` takes `isVowel` as a prop so `ui` stays independent.
- S02: SW uses `clientsClaim` (first visit works offline) and denies navigation fallback under `${base}parents/`. Apps compile to `.tsbuild/` (git-ignored); each app/package with JSX tests has its own `vitest.config.ts` (oxc JSX = preact, happy-dom).
- S02: `pnpm e2e` builds + previews the child app on port 4173; CI needs `pnpm exec playwright install --with-deps chromium`.
- S01: versions are TypeScript 7 (`tsc -b`), Vitest 5 (root `projects`), Biome 2.6 (`linter.rules.preset`), zod 4, preact 11. Packages export `src/index.ts` directly; `tsc -b` emits only `.d.ts` to `dist/`.
- S01: Biome 2.6 also formats Markdown; `*.md` and `prototype/` are excluded on purpose (it rewrote all docs). `.gitattributes` forces LF; `*.tsbuildinfo` is git-ignored (committed copies broke clean-clone builds).
- S01: pnpm 11 auto-runs an install before `pnpm <script>`.
- S02: `gh` is installed and logged in (Nethanelb). If `gh` isn't on PATH in a session, call `"/c/Program Files/GitHub CLI/gh.exe"`. Sessions open their own PRs with `gh pr create --body-file` (PowerShell 5.1 breaks multi-line `--body`).
- S00: prototype = claude.ai artifact slug `011308fe-8d30-45dc-9202-194debf6cbad` (read with the claude-artifacts `read_artifact` tool). S01 saves it to `prototype/index.html`.

## Follow-ups (found during work, not yet scheduled)
- Syllables with no picture word yet (no meet row, never a round prompt): su tu lo bu do vu ru zo pu. Add words (teacher review of the word bank) and they appear automatically. TO needs new takes if T should have it.
- b d p q: q has one picture word ("quadro"); more qu- words would vary its rounds.
- `packages/audio-assets` `checkManifest` test runs ~4.7 s against Vitest's 5 s limit and timed out once under full `pnpm check` load: raise its timeout or speed it up.
- Il suono della lettera still has text `revealNote`s (mouth hints) after a win; consider a picture or nothing, like the hints.
- The local parent view (S16) will move to / sync with `apps/parent` in M2; the notebook form then gets photo reading.
- The parent "What each game trains" tip is the prototype's text (asked to port it exactly); it doesn't name the 4 new games yet.
- Che lettera picks partners per word stage via a static `italianPack` in `games/shared.ts`; when a second language arrives, `eligible` needs the active pack (extend `GameDef.eligible` with the pack).
- e2e downloads all 825 clip files in every test (~5–10 s each); if CI gets slow, share a warmed browser context or serve a smaller test manifest.
- The calm phrase `bravissima-calma` text lives twice (child `it.json` `calm.done` and `tools/audio/src/phrases.ts`); a test could keep them in step.
- No Vitest coverage provider is installed (`@vitest/coverage-v8`); add one if we want coverage numbers in CI.

## Waiting on the parents (not code)
- [x] Voice audition with an Italian speaker (2026-12-15): Azure, Palmira primary + Isabella for words and sentences
- [x] ~~Native speaker records the core ~100 words and the letter sounds~~: not needed for now, Palmira's TTS letter sounds are fine (parents, 2026-12-15); revisit if a clip gets flagged
- [ ] Listen to the 825 clips in `pnpm audio:review` (an Italian speaker; ~30 min with the A key). Not blocking: the app already plays them
- [ ] A teacher checks the word bank and curriculum map: **ready to send** (`docs/review/word-bank-it.md`, generated in S05)
- [ ] Phone-test S18b: play Il suono della lettera at the vowels with right answers until the ⭐ "Sfida" comes up; after passing it, M P L should be met and played (the parent Class stage card then shows her own step)
- [ ] Confirm the fixed letter sounds (15 consonants) on https://claude.ai/artifact/XAFu9TtBGDLMNuMQona8VG and paste the result to Claude; record any still wrong
- [ ] Phone-test S18c: miss a letter in Il suono della lettera on purpose a few times: the hint names a different word each time, that letter comes back more, and the parent "How she is learning" card lists it as "needs practice"
- [ ] After the S19 fix deploy: tap "Aggiorna", stay online until the download bar finishes, then re-check A, O, P on the meet card
- [ ] Glance at the pictures in `docs/review/word-bank-it.md` (18 words lost theirs on 2026-12-16; say if one should come back)
- [x] **Pick takes by ear** (2026-12-16, all applied; TO had none right) on https://claude.ai/artifact/2Rcox73gKuqJLm8UbTCkom (PANE, APE, PAPÀ for Il robot parla; PO PU MO MU… for the letters), then paste the copied line to Claude
- [ ] **Run [the manual test checklist](manual-test-checklist.md) on her phone** (S19b, with Claude)
- [ ] **Set her class stage** in the app: home → "Per mamma e papà" → hold 3 s → Class stage (a new phone starts at the vowels)
