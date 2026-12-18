import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bankSample, loadLanguage } from '@parole/content';
import { requiredClips } from '@parole/core';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Shown in the parent view: the release (package.json), build date and commit (CI sets GITHUB_SHA).
const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as {
  version: string;
};
process.env.VITE_APP_VERSION ??= `${version} (${new Date().toISOString().slice(0, 10)}, ${(process.env.GITHUB_SHA ?? 'local').slice(0, 7)})`;

// GitHub Pages project site: the child app lives at /parole/. CI may override with BASE_PATH.
const base = process.env.BASE_PATH ?? '/parole/';

const AUDIO_ASSETS = fileURLToPath(new URL('../../packages/audio-assets', import.meta.url));
const PICTURE_ASSETS = fileURLToPath(new URL('../../packages/picture-assets', import.meta.url));

/**
 * The pictogram files the pack uses (S22c), as `it/<id>.png`; test builds only the sample's
 * (as for clips). Picked by the parents with `pnpm words:pictures`; licence in the folder's README.
 */
function pictureFiles(mode: string): string[] {
  const full = loadLanguage('it');
  const words = mode === 'test' ? bankSample(full.words) : full.words;
  return [...new Set(words.flatMap((w) => (w.pictogram ? [`it/${w.pictogram}.png`] : [])))];
}

/** Copies the pictograms into the build under `pictures/`, and serves them in dev. */
function pictureAssets(mode: string): Plugin {
  return {
    name: 'parole-picture-assets',
    generateBundle() {
      for (const file of pictureFiles(mode)) {
        this.emitFile({
          type: 'asset',
          fileName: `pictures/${file}`,
          source: readFileSync(join(PICTURE_ASSETS, file)),
        });
      }
    },
    configureServer(server) {
      const prefix = `${base}pictures/`;
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? '';
        if (!path.startsWith(prefix)) return next();
        const file = decodeURIComponent(path.slice(prefix.length));
        if (!pictureFiles(mode).includes(file)) return next();
        res.setHeader('Content-Type', 'image/png');
        res.end(readFileSync(join(PICTURE_ASSETS, file)));
      });
    },
  };
}

/** `manifest.json` plus every file under `clips/`, as paths relative to the package. */
function audioFiles(): string[] {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
    );
  const clips = join(AUDIO_ASSETS, 'clips');
  const files = existsSync(clips) ? walk(clips).filter((f) => !f.endsWith('.gitkeep')) : [];
  return ['manifest.json', ...files.map((f) => relative(AUDIO_ASSETS, f).replaceAll('\\', '/'))];
}

interface ClipFile {
  file: string;
  variants?: { file: string }[];
}

/**
 * Test builds (S22b): only the clips of the test pack (hand-made words + a sample of the word
 * bank, as `basePack()` makes it), so each e2e test downloads hundreds of files, not thousands.
 * This config needs `--configLoader runner` (package.json) to import the workspace packages.
 */
function testAudio(): { manifest: string; files: string[] } {
  const raw = JSON.parse(readFileSync(join(AUDIO_ASSETS, 'manifest.json'), 'utf8')) as {
    version: number;
    clips: Record<string, ClipFile>;
  };
  const full = loadLanguage('it');
  const keep = new Set(requiredClips({ ...full, words: bankSample(full.words) }));
  const clips = Object.fromEntries(Object.entries(raw.clips).filter(([id]) => keep.has(id)));
  const files = Object.values(clips).flatMap((c) => [
    c.file,
    ...(c.variants ?? []).map((v) => v.file),
  ]);
  return { manifest: `${JSON.stringify({ ...raw, clips }, null, 2)}\n`, files };
}

/** Copies @parole/audio-assets into the build under `audio/`, and serves it in dev. */
function audioAssets(mode: string): Plugin {
  return {
    name: 'parole-audio-assets',
    generateBundle() {
      if (mode === 'test') {
        const { manifest, files } = testAudio();
        this.emitFile({ type: 'asset', fileName: 'audio/manifest.json', source: manifest });
        for (const file of files) {
          this.emitFile({
            type: 'asset',
            fileName: `audio/${file}`,
            source: readFileSync(join(AUDIO_ASSETS, file)),
          });
        }
        return;
      }
      for (const file of audioFiles()) {
        this.emitFile({
          type: 'asset',
          fileName: `audio/${file}`,
          source: readFileSync(join(AUDIO_ASSETS, file)),
        });
      }
    },
    configureServer(server) {
      const prefix = `${base}audio/`;
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? '';
        if (!path.startsWith(prefix)) return next();
        const file = decodeURIComponent(path.slice(prefix.length));
        if (!audioFiles().includes(file)) return next();
        res.setHeader('Content-Type', file.endsWith('.json') ? 'application/json' : 'audio/mpeg');
        res.end(readFileSync(join(AUDIO_ASSETS, file)));
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  base,
  plugins: [
    preact(),
    audioAssets(mode),
    pictureAssets(mode),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      // public/icons is already matched by globPatterns below.
      includeManifestIcons: false,
      manifest: {
        name: 'Parole',
        short_name: 'Parole',
        description: 'Giochi di lettura e scrittura',
        lang: 'it',
        dir: 'ltr',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#FFF8E7',
        background_color: '#FFF8E7',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // App shell + the self-hosted Andika font (woff2 only: every target browser reads it).
        // The audio manifest is precached too; clip files go to the runtime cache below
        // (downloaded on first run by src/audio/preload.ts).
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}', 'audio/manifest.json'],
        // Pictograms (S22c) are downloaded with the clips (src/audio/preload.ts), not precached.
        globIgnores: ['pictures/**'],
        navigateFallback: 'index.html',
        // The parent app lives inside this scope (/parole/parents/); never answer it with the child shell.
        navigateFallbackDenylist: [new RegExp(`^${base}parents/`)],
        // First visit: take control at once so airplane mode works right after the first load.
        // Updates still wait for the "Aggiorna" button (registerType: 'prompt').
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Must match src/audio/preload.ts (AUDIO_CACHE), which fills this cache.
            urlPattern: /\/(clips|packs|pictures)\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'parole-audio-v1',
              cacheableResponse: { statuses: [0, 200] },
              rangeRequests: true,
            },
          },
        ],
      },
    }),
  ],
}));
