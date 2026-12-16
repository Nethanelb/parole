# S19b: Phone check and the v0.1.0 release

**Goal:** the parents run the manual checklist on her phone with Claude, blocking problems get fixed, and v0.1.0 is tagged and released.

Runs after S19 (which wrote the checklist, the "Pa" icon, the version line and the README parent sections). The user holds the phone; Claude can't see it, so work from what they report.

## Read first
- `docs/TRACKER.md` (handoff notes)
- `docs/manual-test-checklist.md`

## Steps
1. Ask the user which checklist sections they have done and what failed (they paste the "Problems found" table or describe it). Go section by section if they are doing it live.
2. For each problem: decide blocking (she can't play, audio missing, progress lost, a red/harsh moment, a speech-synthesis voice) or not. Fix blocking ones in this session with a test; the rest go to TRACKER follow-ups.
3. Section 8 (update banner) needs a deploy: this session's own merge is the deploy to test it with. Ask the user to check it after the merge and report.
4. When the checklist is ticked (section 8 may be confirmed after the merge): tag `v0.1.0` on `main` (`git tag -a v0.1.0 -m "Parole v0.1.0 (M1)"`, push the tag) and create the GitHub release with `gh release create v0.1.0 --notes-file …`: what she can play (13 games), offline, audio, parent area, and the known gaps (follow-ups). Ask the user before pushing the tag.
5. TRACKER: M1 done, current milestone M1.5, S20 `NEXT`; tick the "Waiting on the parents" items they confirmed.

## Done when
She has played Parole offline on her phone, the checklist is ticked, and the v0.1.0 release is on GitHub.
