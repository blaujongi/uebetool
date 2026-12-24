// node tests/e2e/shot.mjs <pfad> <png> [breite] [höhe]
import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process';
const [, , path, out, w = 820, h = 1100] = process.argv; const port = 8100 + Math.floor(Math.random() * 500);
const srv = spawn('node', ['tools/serve.mjs', '.', String(port)]); await new Promise((r) => setTimeout(r, 300));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => console.log(m.text())); p.on('pageerror', (e) => console.log('ERR', e.stack)); await p.goto(`http://localhost:${port}${path}`); await p.waitForFunction(() => document.title === 'done', null, { timeout: 15000 }).catch(() => console.log('timeout')); await p.screenshot({ path: out, fullPage: true }); await b.close(); srv.kill();
