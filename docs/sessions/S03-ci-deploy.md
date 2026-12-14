# S03: CI/CD and GitHub Pages

**Goal:** every PR is checked automatically, and every merge to `main` deploys both apps to https://nethanelb.github.io/parole/.

## Read first
- `docs/TRACKER.md`, root `package.json`, `playwright.config.ts`

## Steps
1. **`.github/workflows/ci.yml`**: runs on `pull_request` and on `push` to any branch except `main`.
   - Steps: checkout → pnpm/action-setup → setup-node 24 with pnpm cache → `pnpm install --frozen-lockfile` → `pnpm check` → `pnpm exec playwright install --with-deps chromium` → `pnpm e2e`.
   - Upload the Playwright report as an artifact when a run fails.
2. **`.github/workflows/deploy.yml`**: runs on `push` to `main` and on `workflow_dispatch`.
   - Permissions: `pages: write`, `id-token: write`, `contents: read`. Concurrency group `pages`.
   - Run the same checks, then build the child app (`BASE_PATH=/parole/`) and the parent app (`BASE_PATH=/parole/parents/`).
   - Put both into `site/`, with the child build at the root and the parent build in `site/parents/`.
   - Then `actions/upload-pages-artifact` → `actions/deploy-pages`.
3. **Enable Pages** (once): `gh api -X POST repos/Nethanelb/parole/pages -f build_type=workflow`. If it already exists, use `-X PUT`.
4. **Optional, ask the user first:** branch protection on `main` that requires the `ci` check.
5. README: add a "Deploy" section and a CI badge.

## Done when
- A PR shows a green `ci` check.
- After merging, https://nethanelb.github.io/parole/ shows the child home screen and `/parole/parents/` shows the placeholder.
- On a phone (or Chrome DevTools device mode), the child app offers "Install app".

## Out of scope
The Supabase keep-alive workflow (M2).
