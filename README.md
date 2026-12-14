# Parole

An offline-first learning app for a young reader with dyslexia. Version 1: Italian.

- `apps/child`: phone-first PWA, plays fully offline, syncs on Wi-Fi
- `apps/parent`: parent dashboard (progress, notebook photos, pack approval, audio review)
- `packages/core`: pure TypeScript: shared types, skill model, session builder
- `packages/content`: word bank and lesson-pack schemas
- `packages/ui`: design tokens and shared Preact components
- `packages/audio-assets`: pre-generated audio clips and manifest
- `supabase/`: database migrations and edge functions (EU region)
- `tools/audio`: pre-generated speech pipeline
- `prototype/index.html`: the original ten-game prototype (reference only)

Project rules live in [CLAUDE.md](CLAUDE.md). Build progress: [docs/TRACKER.md](docs/TRACKER.md). Design: [docs/PLAN.md](docs/PLAN.md). Architecture and dependency rules: [docs/architecture.md](docs/architecture.md); decisions: [docs/adr/](docs/adr/).

## Development

Requirements: Node 24 (see `.nvmrc`) and pnpm 11 (`corepack enable` picks the version from `package.json`).

```sh
pnpm install
pnpm check     # lint + typecheck + unit tests + dependency guard
pnpm format    # format code with Biome
pnpm test      # unit tests only (Vitest)
pnpm deps      # dependency guard only
```

## Status

Monorepo scaffold in place (S01); no apps yet. The child app arrives in S02, CI and deploy in S03.

Parole is a practice aid, not a diagnosis or treatment.
