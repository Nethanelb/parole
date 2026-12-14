# S19: Her phone: install, checklist, M1 release

**Goal:** Parole v0.1.0, installed on her Android phone and checked by hand.

## Read first
- `docs/TRACKER.md` (all handoff notes and follow-ups)

## Steps
1. **`docs/manual-test-checklist.md`** (Android Chrome):
   - Install from https://nethanelb.github.io/parole/ (menu → Install app).
   - First run online: the audio download finishes.
   - Airplane mode → force-close → reopen → play one session of **every** game.
   - Check that audio plays in every game and that there's no speech-synthesis voice anywhere.
   - Check the parent gate, the stage setting and a manually added notebook word.
   - Deploy a small change, reopen online and see the update banner; check that progress is kept.
   - Check that persistent storage shows as granted.
   - Try reduced motion and dark mode from Android settings.
2. Run the whole checklist with the user (they hold the phone). Fix blocking problems in this session; small ones go in TRACKER follow-ups.
3. Polish:
   - app icon and splash
   - a version number on the parent page
   - README: user-facing sections for the parents ("How to install", "How to set her class stage", "How to add notebook words")
4. Release: tag `v0.1.0`, write the GitHub release notes, and set the TRACKER milestone to M1.5/M2.
5. **Split `docs/sessions/LATER.md` into detailed session files** for M1.5 and M2, using the same format as S01-S18, based on what was learned in M1.

## Done when
She has played Parole offline on her phone, and the checklist is ticked.
