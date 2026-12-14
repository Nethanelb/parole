# 0004: Pre-generated audio only

**Context.** The prototype used browser speech synthesis, whose quality and Italian accent vary by phone, and which may be missing entirely offline. For a child learning sounds, a wrong pronunciation is harmful.

**Decision.** All speech is pre-generated (cloud TTS reviewed by a native speaker, or human recordings, which always win) and shipped as MP3 clips with predictable ids and a manifest. The child app never uses speech synthesis; a missing clip shows the word and logs the gap.

**Consequences.** Consistent, reviewable audio that works offline. Needs a generation and review pipeline (`tools/audio`) and TTS keys kept out of the repo. Notebook words get synthetic clips, marked pending review, before they reach her phone.
