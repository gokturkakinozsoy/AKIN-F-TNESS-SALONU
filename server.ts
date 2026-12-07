import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { mountApiRoutes } from './api/_lib/router';
import { injectRouteSeoIntoHtml } from './shared/seo/routeMeta';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// dist-server/server.js içinden çalıştırıldığında kök dizini doğru çöz
const ROOT_DIR =
  path.basename(__dirname) === 'dist-server'
    ? path.resolve(__dirname, '..')
    : __dirname;

const PORT = Number(process.env.DEFAULT_APP_PORT || process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const distPath = path.join(ROOT_DIR, 'dist');
const indexHtmlPath = path.join(distPath, 'index.html');
const devIndexHtmlPath = path.join(ROOT_DIR, 'index.html');
const faviconSvgPath = path.join(ROOT_DIR, 'public', 'favicon.svg');

function resolveRequestOrigin(req: express.Request): string {
  const host = req.get('host');
  if (!host) return 'https://akinfitness.com';
  const proto =
    req.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.protocol || 'https';
  return `${proto}://${host}`;
}

async function startServer() {
  const app = express();

  // Ortak güvenlik başlıkları (AI Studio iframe uyumu için X-Frame-Options yalnızca vercel.json'da tutulur)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(self), microphone=(), geolocation=(), payment=()'
    );
    next();
  });

  app.get(['/favicon.ico', '/favicon.svg'], (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    if (fs.existsSync(faviconSvgPath)) {
      res.type('image/svg+xml').sendFile(faviconSvgPath);
      return;
    }
    res.status(204).end();
  });

  app.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );
  app.use(express.urlencoded({ extended: false }));

  // Tek merkezli API rotaları (Vercel /api/* ile birebir aynı handler'lar)
  mountApiRoutes(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: ROOT_DIR,
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        allowedHosts: true,
      },
      appType: 'custom',
    });

    // Önizleme tarayıcılarında önceden önbelleğe alınmış eski SW kayıtlarını otomatik temizle
    app.get(['/dev-sw.js', '/sw.js'], (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.type('application/javascript; charset=utf-8');
      res.send(`
self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    } catch {}
    try {
      await self.registration.unregister();
    } catch {}
  })());
});
`);
    });

    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      try {
        const rawTemplate = fs.readFileSync(devIndexHtmlPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(
          req.originalUrl,
          rawTemplate
        );
        const html = injectRouteSeoIntoHtml(
          transformed,
          req.path,
          resolveRequestOrigin(req),
          'tr'
        );
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.status(200).send(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );

    // Service Worker ve Web App Manifest hiçbir zaman bayat önbellekten dönmemeli
    app.get(['/sw.js', '/manifest.webmanifest', '/registerSW.js'], (req, res, next) => {
      const target = path.join(distPath, req.path.replace(/^\/+/, ''));
      if (!fs.existsSync(target)) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      if (req.path.endsWith('.webmanifest')) {
        res.type('application/manifest+json');
      } else {
        res.type('application/javascript');
      }
      res.sendFile(target);
    });

    app.use(
      express.static(distPath, {
        index: false,
        maxAge: '1h',
      })
    );

    app.get('*', (req, res) => {
      if (!fs.existsSync(indexHtmlPath)) {
        res
          .status(500)
          .send(
            'Üretim derlemesi bulunamadı. Lütfen önce "npm run build" çalıştırın.'
          );
        return;
      }
      const rawHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
      const html = injectRouteSeoIntoHtml(
        rawHtml,
        req.path,
        resolveRequestOrigin(req),
        'tr'
      );
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.status(200).send(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Server (${isProduction ? 'production' : 'development'}) listening on http://0.0.0.0:${PORT}`
    );
  });
}

void startServer();
