# S32: Notebook photo pipeline (server)

**Goal:** a notebook photo becomes structured data (what the class taught, which words, what she wrote) with a confidence for each part, and the image is deleted at once.

## Why (research report, rules 10, 11, 16 and the conclusion)
- A classe prima letter page: DATA top left, a glued scene with a big letter and its key word, then model rows (teacher in grey pencil) finished by the child. The **school frontier** comes from the big letter, the first character of model rows, CV rows (MA ME MI MO MU) and rule headings (CHI CHE, GN, GLI, SCI SCE). Order pages by DATA, then photo time, then upload order.
- Only **dettato / autodettato** pages show her own spelling decisions; copy pages mostly show handwriting. Weight dictation far above copy.
- Error tags (BVSCO tradition): **F** phonological (voicing swaps, omissions, additions, inversions), **NF** non-phonological (fusions/splits, homophone graphemes, H), **A** accenti e doppie; one tag per word, F > NF > A; a separate **mirror** tag. Errors on units the class hasn't taught carry no information.
- The weakest link is extraction: every classification needs a confidence; low-confidence pages go to a parent before they move the frontier or count as errors.

## Read first
- `docs/TRACKER.md` (handoff notes S20, S23, S28, S29)
- `docs/research/italian-grade1-progression.md` ("Dictation pages, not copy pages" and the conclusion)
- `supabase/functions/` (S29), `packages/content/src/schema.ts`

## Steps
1. Client side (dashboard): the photo is resized and stripped of metadata except its capture time before upload.
2. `/notebook` edge function: calls Claude vision (key only as a Supabase secret; use the `claude-api` skill for the current model and request shape) with a structured-output schema: page type (letter page / dettato / autodettato / copy / other), date, units seen (with which cue), words, her spelling per word, error tag, confidence per field.
3. The image is never stored: process in memory and delete; log only the extracted JSON. Test that no storage bucket write happens.
4. Server TTS adapter (port `tools/audio` adapters to Deno or call them from a function) makes audio for new words, marked `pending` review; a personal pack is built.
5. Tests with fixed fake model responses (no network in CI): validation, tag priority, untaught-unit errors ignored, low confidence flagged.
6. A short evaluation with 5–10 real (parent-supplied) pages, run by hand, results in `docs/` without images or her name.

## Done when
A photo yields words, units and tagged errors with confidences, nothing of the image is kept, and the tests pass.
