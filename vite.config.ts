import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineConfig, mergeConfig, type Plugin, type UserConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { findShareEntry, renderSharePage } from './scripts/share-pages';

// Vite blocks unknown Host headers (DNS-rebinding protection). Machine-specific
// hostnames belong in the gitignored vite.config.local.mjs, never in git.
const localConfigPath = resolve(process.cwd(), 'vite.config.local.mjs');
const defaultHosts = ['localhost', '127.0.0.1'];

async function loadLocalConfig(): Promise<UserConfig> {
  if (!existsSync(localConfigPath)) return {};
  const local = await import(pathToFileURL(localConfigPath).href);
  return local.default ?? {};
}

/**
 * In production these pages are written into dist by
 * scripts/build-share-pages.ts. In dev, serve the same generated HTML so the
 * share link can be checked without a build.
 */
function sharePreviewPages(): Plugin {
  return {
    name: 'table-stakes-share-preview-pages',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split('?')[0] ?? '';
        const match = pathname.match(/^\/share\/([a-z0-9-]+)\/?$/);
        if (!match) {
          next();
          return;
        }
        const entry = findShareEntry(match[1]);
        if (!entry) {
          next();
          return;
        }
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(renderSharePage(entry, { scriptSrc: '/src/share-page.ts' }));
      });
    },
  };
}

export default defineConfig(async () => {
  const base: UserConfig = {
    base: './',
    plugins: [
      react(),
      // Installable and offline-capable build. The service worker is generated
      // only for production builds; the dev stub is a no-op. Updates are
      // offered in the UI instead of reloading under the player.
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        devOptions: { enabled: false },
        // `.json` is served reliably by static hosts; some hosts send
        // `.webmanifest` as an opaque type.
        manifestFilename: 'manifest.json',
        manifest: {
          name: 'Table Stakes',
          short_name: 'Table Stakes',
          description:
            'A small game about the impossible job of product management.',
          lang: 'en',
          dir: 'ltr',
          display: 'standalone',
          orientation: 'any',
          theme_color: '#101a22',
          background_color: '#101a22',
          categories: ['games', 'entertainment'],
          // Relative so the same build works at a domain root and under a
          // GitHub Pages subpath.
          start_url: './',
          scope: './',
          icons: [
            {
              src: 'icons/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'icons/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'icons/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2,json,webmanifest}'],
          globIgnores: ['**/fonts/*.txt', '**/fonts/README.md'],
          navigateFallback: 'index.html',
          // Share pages are separate generated documents, not app routes.
          navigateFallbackDenylist: [/\/share\//],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: false,
        },
      }),
      sharePreviewPages(),
    ],
    server: {
      host: '0.0.0.0',
      port: 5173,
      allowedHosts: defaultHosts,
    },
    preview: {
      host: '0.0.0.0',
      port: 4173,
      allowedHosts: defaultHosts,
    },
  };

  const local = await loadLocalConfig();
  return mergeConfig(base, local);
});
