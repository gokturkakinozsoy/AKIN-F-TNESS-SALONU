import express from 'express';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import usageStatusHandler from './api/ai/usage-status';
import generateRoutineHandler from './api/ai/generate-routine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.DEFAULT_APP_PORT || 3000);
const distPath = path.join(__dirname, 'dist');
const indexHtmlPath = path.join(distPath, 'index.html');

function ensureBuildExists() {
  if (!fs.existsSync(indexHtmlPath)) {
    console.log('Building production bundle...');
    execSync('npx vite build', { stdio: 'inherit', cwd: __dirname });
  }
}

let cachedHtml = '';
let cachedMtimeMs = 0;

function buildInlinedHtml(): string {
  ensureBuildExists();
  const stat = fs.statSync(indexHtmlPath);
  if (cachedHtml && stat.mtimeMs === cachedMtimeMs) {
    return cachedHtml;
  }

  let html = fs.readFileSync(indexHtmlPath, 'utf-8');

  html = html.replace(
    /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']\/?([^"']+)["'][^>]*>/gi,
    (fullMatch, relHref: string) => {
      const cssFile = path.join(distPath, relHref.replace(/^\//, ''));
      if (fs.existsSync(cssFile)) {
        const cssContent = fs.readFileSync(cssFile, 'utf-8');
        return `<style>${cssContent}</style>`;
      }
      return fullMatch;
    }
  );

  let inlinedScripts = '';
  html = html.replace(
    /<script\s+[^>]*src=["']\/?([^"']+)["'][^>]*><\/script>/gi,
    (fullMatch, relSrc: string) => {
      if (relSrc.includes('_aistudio-iframe')) {
        return fullMatch;
      }
      const jsFile = path.join(distPath, relSrc.replace(/^\//, ''));
      if (fs.existsSync(jsFile)) {
        const jsContent = fs
          .readFileSync(jsFile, 'utf-8')
          .replace(/<\/script/gi, '<\\/script')
          .replace(/<\/head/gi, '<\\/head');
        inlinedScripts += `<script type="module">${jsContent}</script>\n`;
        return '';
      }
      return fullMatch;
    }
  );

  if (inlinedScripts) {
    html = html.replace('</body>', () => `${inlinedScripts}</body>`);
  }

  cachedHtml = html;
  cachedMtimeMs = stat.mtimeMs;
  return cachedHtml;
}

app.get('/favicon.ico', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
  res.status(204).end();
});

app.use(express.json());

// Mount Vercel Serverless Function handlers in local Express server
app.all('/api/ai/usage-status', (req, res) => usageStatusHandler(req, res));
app.all('/api/ai/generate-routine', (req, res) => generateRoutineHandler(req, res));

app.use(
  express.static(distPath, {
    index: false,
    maxAge: '1h',
  })
);

app.get('*', (_req, res) => {
  try {
    const html = buildInlinedHtml();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.status(200).send(html);
  } catch (err) {
    console.error('Error serving HTML:', err);
    res.status(500).send('Sunucu hazırlanıyor, lütfen sayfayı yenileyin.');
  }
});

// Warm up cache before listening
try {
  buildInlinedHtml();
} catch (err) {
  console.error('Initial build warmup error:', err);
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
