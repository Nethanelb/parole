# S01: Monorepo scaffold and tooling

**Goal:** an empty but correct pnpm monorepo where `pnpm check` passes, plus the prototype saved for reference and the architecture docs.

## Read first
- `CLAUDE.md`, `docs/TRACKER.md`
- `docs/PLAN.md`, sections "Repository structure", "Key designs" and "Product rules for learning" (needed for the CLAUDE.md update)

## Steps
1. **Save the prototype.** Read the claude.ai artifact with slug `011308fe-8d30-45dc-9202-194debf6cbad` (claude-artifacts `read_artifact`) and write its HTML exactly as it is to `prototype/index.html`. Remove `prototype/.gitkeep`. If the tool isn't available, add a `BLOCKED` note and ask the user to paste the file.
2. **Workspace**
   - `pnpm-workspace.yaml`: `apps/*`, `packages/*`, `tools/*`.
   - Root `package.json`: `"private": true`, `packageManager: pnpm@11`, `engines.node >=24`. Add `.nvmrc` with `24`.
   - Root scripts: `lint` (biome check .), `format` (biome format --write .), `typecheck` (tsc -b), `test` (vitest run), `check` (lint + typecheck + test + deps), `e2e` (playwright test; filled in S02), `deps` (node tools/check-deps.mjs).
3. **TypeScript**
   - `tsconfig.base.json`: strict, `noUncheckedIndexedAccess`, `noImplicitOverride`, `verbatimModuleSyntax`, ES2022, moduleResolution `bundler`, `jsx: react-jsx`, `jsxImportSource: preact`.
   - Root `tsconfig.json` with project references to every package.
4. **Packages.** Each gets `package.json` (name `@parole/<name>`, `type: module`, `exports` pointing at `src/index.ts`), `tsconfig.json` (composite, references to its dependencies), `src/index.ts` and one smoke test:
   - `packages/core`: no workspace dependencies.
   - `packages/content`: depends on core; add `zod`.
   - `packages/ui`: no workspace dependencies; add `preact`.
   - `packages/audio-assets`: `src/index.ts` exports nothing yet; add a `clips/` folder with a `.gitkeep`.
5. **Biome** (`biome.json`): recommended rules, 2-space indent, line width 100, ignore `prototype/`, `dist/` and `**/clips/**`.
6. **Vitest:** a root `vitest.config.ts` using `projects` to pick up `packages/*` and `apps/*`.
7. **Dependency guard:** `tools/check-deps.mjs` reads each workspace `package.json` and fails if a package breaks a rule:
   - `core` depends on nothing in the repo.
   - `content` depends on `core` only.
   - `ui` depends on nothing in the repo.
   - No package depends on an app.
8. **Docs**
   - `docs/architecture.md`: the folder tree, dependency rules and a short data-flow description (attempts log → progress → session builder). Link to PLAN.md for the rest.
   - ADRs in `docs/adr/`, one short paragraph each (context / decision / consequences): `0001-android-first-pwa.md`, `0002-playable-first-milestones.md`, `0003-attempts-log-source-of-truth.md`, `0004-pre-generated-audio-only.md`, `0005-supabase-free-with-keepalive.md`.
9. **Update `CLAUDE.md`**
   - Add a "Structure and dependency rules" section (short).
   - Add a "Learning rules" section: notebook-driven practice; the mix of 50% current, 30% review and 20% preview; confidence first (meet round, start and end on a win, no 2 previews in a row, preview mistakes don't lower mastery for the first 3 appearances, ease off after 2 misses).
   - Add a "Sessions" section: "Start every session by reading docs/TRACKER.md."

## Done when
- `pnpm install && pnpm check` passes on a clean clone.
- Breaking a dependency rule on purpose makes `pnpm deps` fail (try it, then undo).
- `prototype/index.html` is about 607 lines.

## Out of scope
Apps, PWA, CI and any real logic.
