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

## Local development

```sh
pnpm --filter child dev       # child app at http://localhost:5173/parole/
pnpm --filter parent dev      # parent placeholder at http://localhost:5173/parole/parents/
pnpm --filter child build     # production build with the service worker, in apps/child/dist
pnpm --filter child preview   # serve that build at http://localhost:4173/parole/
pnpm --filter child icons     # redraw the placeholder "P" app icons
```

The service worker only runs in a build (`build` + `preview`), not in `dev`. Both apps read their base path from `BASE_PATH` (defaults: `/parole/` and `/parole/parents/`).

End-to-end and offline tests use Playwright on a Pixel 7 profile:

```sh
pnpm exec playwright install chromium   # once
pnpm e2e                                # builds and previews the child app, then runs apps/*/e2e
```

Design system: import `@parole/ui/styles.css` once per app. It brings the self-hosted Andika font (from `@fontsource/andika`, never a CDN), the colour tokens from the prototype (cream background, pink vowels, blue consonants, dark mode), 56 px tap targets and a reduced-motion reset. Components: `TapButton`, `ColoredWord`, `Option`, `Stars`. Child UI text lives in `apps/child/src/i18n/it.json` and goes through `t(key)`.

## Status

Child app shell, PWA and design system in place (S02): an installable, offline Italian home screen and an empty parent app. CI and deploy arrive in S03.

Parole is a practice aid, not a diagnosis or treatment.
