// Solaris GP: Sunset Circuit — Local Static Development & Screenshot Server

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const GAME_DIR = resolve(join(ROOT, 'game'));
const PORT = parseInt(process.env.PORT || '8080', 10);

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const server = createServer((req, res) => {
  const urlObj = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  let relPath = decodeURIComponent(urlObj.pathname);
  if (relPath === '/' || relPath === '') relPath = '/index.html';

  const safePath = normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = resolve(join(GAME_DIR, safePath));

  if (!fullPath.startsWith(GAME_DIR) || !existsSync(fullPath) || !statSync(fullPath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const mime = MIME_TYPES[extname(fullPath).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': 'no-store',
  });
  createReadStream(fullPath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Solaris GP running at http://127.0.0.1:${PORT}`);
});
