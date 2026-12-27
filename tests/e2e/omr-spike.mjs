import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process'; import { readFileSync, writeFileSync } from 'node:fs';
const srv = spawn('node', ['tools/serve.mjs', 'app', '8091']); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.addInitScript(() => ['frei', 'mehr'].forEach((k) => sessionStorage.setItem(k, '1'))); p.on('console', m => console.log('C', m.text()));
await p.route('**/blank.html', r => r.fulfill({ contentType: 'text/html', body: '<p>x' })); await p.goto('http://localhost:8091/blank.html');
const img = [...readFileSync(process.argv[2])];
const t = Date.now();
const r = await p.evaluate((img) => new Promise((res) => { const t0 = performance.now(); const log = []; const w = new Worker('/js/erkennung/worker.js', { type: 'module' }); w.onerror = e => res({ type: 'werr', m: e.message, f: e.filename, l: e.lineno }); w.onmessage = ({ data }) => { log.push([Math.round(performance.now() - t0), data.type, data.stage, data.detail].join(' ')); if (data.type !== 'status') res({ ...data, log }); }; const u = new Uint8Array(img); w.postMessage({ id: 1, image: u.buffer }); }), img);
console.log(r.log?.join('\n')); console.log((Date.now() - t) / 1000, 's', r.type, r.message || '', r.m || '', r.f || '', r.l || ''); if (r.xml) { writeFileSync('/tmp/omr/web.musicxml', r.xml); console.log(r.symbols.slice(0, 5)); }
await b.close(); srv.kill();
