// Serves build/ under the GitHub Pages base path, like Pages does (no trailing-slash redirects,
// which break the search index under `docusaurus serve`). Local test use only.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const BASE = '/interview-prep-handbook/';
const ROOT = path.resolve(import.meta.dirname, '../build');
const PORT = Number(process.env.PORT ?? 3300);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain' };

http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!url.startsWith(BASE)) { res.writeHead(404).end(); return; }
  let file = path.join(ROOT, url.slice(BASE.length));
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; } // no ../ escapes
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) file = path.join(ROOT, '404.html');
  const status = file.endsWith(`${path.sep}404.html`) && !url.endsWith('404.html') ? 404 : 200;
  res.writeHead(status, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log(`serving build at http://127.0.0.1:${PORT}${BASE}`));
