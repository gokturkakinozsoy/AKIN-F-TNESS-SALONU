import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

function disableHmrWebSocketPlugin(): Plugin {
  let wsDisabled = false;
  return {
    name: 'disable-hmr-websocket',
    apply: 'serve',
    enforce: 'post',
    configResolved(config) {
      wsDisabled = config.server.ws === false || config.server.hmr === false;
    },
    transform(code, id) {
      if (!wsDisabled) return undefined;
      const cleanId = id.split('?')[0].replace(/\\/g, '/');
      if (!cleanId.endsWith('/vite/dist/client/client.mjs')) return undefined;
      if (!code.includes('await wsTransport.connect(handlers);')) return undefined;
      return code
        .replace('console.debug("[vite] connecting...");', 'void 0;')
        .replace('await wsTransport.connect(handlers);', 'return;')
        .replace('await wsTransport.disconnect();', 'return;')
        .replace('wsTransport.send(data);', 'void data;');
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      disableHmrWebSocketPlugin(),
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'favicon.svg',
          'apple-touch-icon.png',
          'og-image.png',
          'robots.txt',
          'sitemap.xml',
        ],
        manifest: {
          id: '/',
          name: 'Akın Fitness Salonu',
          short_name: 'Akın Fitness',
          description:
            'Akıllı ekipman rehberi, çevrimdışı antrenman kaydı, beslenme takibi ve QR üyelik sistemi.',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait-primary',
          theme_color: '#121416',
          background_color: '#121416',
          lang: 'tr',
          categories: ['fitness', 'health', 'sports'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/__/, /^\/_aistudio/],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: true,
      hmr: false,
      ws: false,
      watch: null,
    },
    build: {
      target: 'esnext',
      cssCodeSplit: true,
      assetsInlineLimit: 4096,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (
              id.includes('react-router-dom') ||
              id.includes('/react/') ||
              id.includes('/react-dom/')
            ) {
              return 'react-vendor';
            }
            if (id.includes('firebase')) {
              return 'firebase-vendor';
            }
            if (
              id.includes('@tanstack/react-query') ||
              id.includes('react-hook-form') ||
              id.includes('@hookform/resolvers') ||
              id.includes('/zod/')
            ) {
              return 'data-form-vendor';
            }
            if (id.includes('lucide-react')) {
              return 'icons-vendor';
            }
            if (id.includes('qrcode') || id.includes('jsqr')) {
              return 'qr-vendor';
            }
            if (id.includes('i18next') || id.includes('sonner')) {
              return 'ux-vendor';
            }
            if (id.includes('@sentry')) {
              return 'monitoring-vendor';
            }
            return undefined;
          },
        },
      },
    },
  };
});
