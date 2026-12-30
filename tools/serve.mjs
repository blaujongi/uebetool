// Kleiner Entwicklungsserver: node tools/serve.mjs <ordner> <port>; KERNE=1 schaltet mehrere Rechenkerne für die Erkennung frei
import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { join, normalize, extname } from 'node:path';
const [root = 'app', port = '8080'] = process.argv.slice(2);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
http.createServer((q, r) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p);
  try {
    const s = statSync(f);
    r.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream', 'content-length': s.size, 'cache-control': 'no-cache', ...(process.env.KERNE ? { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'credentialless' } : {}) });
    createReadStream(f).pipe(r);
  } catch { r.writeHead(404); r.end('404'); }
}).listen(+port, () => console.log('http://localhost:' + port));
