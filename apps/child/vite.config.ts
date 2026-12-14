import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages project site: the child app lives at /parole/. CI may override with BASE_PATH.
const base = process.env.BASE_PATH ?? '/parole/';

export default defineConfig({
  base,
  plugins: [
    preact(),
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
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        navigateFallback: 'index.html',
        // The parent app lives inside this scope (/parole/parents/); never answer it with the child shell.
        navigateFallbackDenylist: [new RegExp(`^${base}parents/`)],
        // First visit: take control at once so airplane mode works right after the first load.
        // Updates still wait for the "Aggiorna" button (registerType: 'prompt').
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/(clips|packs)\//,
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
});
