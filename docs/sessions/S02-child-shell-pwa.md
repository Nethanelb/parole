# S02: Child app shell, PWA and design system

**Goal:** an installable child PWA with the dyslexia-friendly design system and an offline test, plus an empty parent app.

## Read first
- `CLAUDE.md` (design rules), `docs/architecture.md`
- `prototype/index.html`, **only the first `<style>` blocks (CSS variables, about lines 1-60)**, for the colours

## Steps
1. **Base path.** The site is a GitHub Pages *project site*: the child app is served at `/parole/` and the parent app at `/parole/parents/`. Read the base from the `BASE_PATH` environment variable, defaulting to `/parole/` for the child app.
2. **`packages/ui`**
   - `tokens.css`: colours from the prototype (`--bg #FFF8E7`, `--ink`, `--card`, `--line`, `--vow #d6336c`, `--con #1c64c8`, `--ok`, `--accent`, `--soft`) and its dark-mode values. Letter spacing .06em, line-height 1.6, base 20px, `--tap: 56px`. Add a `prefers-reduced-motion` reset.
   - **Font:** Andika (SIL, OFL licence, made for beginning readers: single-storey a and g, clear b/d) from `@fontsource/andika`. It is self-hosted, bundled by Vite and never loaded from a CDN.
   - Components:
     - `<TapButton>`: at least 56 px, with a visible focus ring.
     - `<ColoredWord text lang>`: vowels and consonants in their two fixed colours, using `isVowel` from props.
     - `<Option>`: a large answer card holding an emoji and/or a word.
     - `<Stars count>`
   - No italics anywhere, left-aligned text and no text justification.
3. **`apps/child`** (Vite + Preact + TypeScript)
   - Depends on `@parole/ui`, `@parole/core` and `@parole/content`.
   - `src/app/router.ts`: a tiny hash router (`#/`, `#/play/:gameId`, `#/calm`, `#/parent`), because hash routes work on Pages without a 404 workaround.
   - `src/i18n/it.json` with a typed `t(key)` helper. All child UI text goes through it.
   - A placeholder home screen in Italian: the title "Parole", a stars pill and one "Respiriamo" button.
4. **PWA** (`vite-plugin-pwa`, `registerType: 'prompt'`)
   - **Manifest:** name "Parole", `lang: it`, `display: standalone`, `orientation: portrait`, cream theme and background, 192/512 and maskable icons (simple generated "P" icons are fine for now).
   - **Precache** the app shell and the font.
   - **Runtime caching:** `CacheFirst` for `**/clips/**` and `**/packs/**`, cache name `parole-audio-v1`.
   - **Update prompt:** a gentle banner, "C'è una versione nuova ✨" with an "Aggiorna" button, shown only on the home screen, never during a game.
5. **`apps/parent`:** a Vite + Preact placeholder at base `/parole/parents/` showing "Parent dashboard: coming in M2". English.
6. **Playwright** (root `playwright.config.ts`)
   - Project `android` = `devices['Pixel 7']`.
   - `webServer` runs `pnpm --filter child build && pnpm --filter child preview`.
   - Test `apps/child/e2e/offline.spec.ts`: load, wait until the service worker controls the page, `context.setOffline(true)`, reload, and expect the home title.
   - Fill in the root `e2e` script.

## Done when
- `pnpm check` and `pnpm e2e` pass.
- `pnpm --filter child dev` shows the cream home screen with Andika and coloured letters (add a sample `<ColoredWord text="mano">` on home for now).
- The README has a "Local development" section.

## Out of scope
CI/deploy (S03), games and data.
