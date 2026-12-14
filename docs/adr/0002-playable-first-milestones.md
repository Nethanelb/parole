# 0002: Playable first, backend later

**Context.** The value is in her practising every day; a backend, sync and dashboard are useful but don't help her play sooner.

**Decision.** Milestone 1 ships a fully offline app with no backend: games, real Italian audio and a local parent view. Supabase, sync and the dashboard come in milestone 2.

**Consequences.** She can use the app weeks earlier. Parents set the curriculum stage and add notebook words by hand until milestone 2. The data layer must be built so sync can be added without migrating away from it (see ADR 0003).
