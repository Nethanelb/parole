# 0003: The attempts log is the source of truth

**Context.** The prototype stored running counters (stars, per-key ok/ko), which can't be recomputed, merged across devices or re-weighted when the model changes.

**Decision.** Every answer is an append-only `Attempt` row (uuid, device, child, time, game, skill, item, correct first try, wrong choice, response time, pack version, synced flag). Progress, mastery, confusions and stars are always computed from the log by `core`.

**Consequences.** Sync is simple (send unsynced rows once per id) and the same `core` code can run on the phone and the server. Changing the skill model needs no data migration. Cache updates and pruning must never touch unsynced rows. The log grows, so computation must stay efficient.
