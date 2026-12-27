// Dialog „Noten aus Foto oder PDF“: in jedem Zustand alles Wesentliche ohne Scrollen, Tippflächen mindestens 44 px
// node tests/e2e/fotodialog.mjs
import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process';
const port = 8893; const srv = spawn('node', ['tools/serve.mjs', 'app', String(port)]); await new Promise((r) => setTimeout(r, 400)); let bad = 0; const ok = (x, t) => { console.log(x ? 'ok ' : '!! ', t); if (!x) bad++; };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [w, hh, expert] of [[384, 763, true], [360, 640, false], [1096, 1752, false], [1560, 780, false]]) {
  const c = await b.newContext({ viewport: { width: w, height: hh }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => { bad++; console.log('ERR', e.stack); });
  await p.goto(`http://localhost:${port}/#/stuecke`); if (expert) await p.getByRole('button', { name: 'Experte' }).tap(); const btn = (n) => p.getByRole('button', { name: n });
  const pic = async (x, y, two = false) => ({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(await p.evaluate(([x, y, two]) => { const k = document.createElement('canvas'); k.width = x; k.height = y; const g = k.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, x, y); g.fillStyle = '#111'; for (const [l, r] of two ? [[0.05, 0.45], [0.55, 0.95]] : [[0.05, 0.95]]) for (let s = 0; s < 6; s++) for (let i = 0; i < 5; i++) g.fillRect(x * l, y * (0.1 + s * 0.14) + i * 10, x * (r - l), 2); return k.toDataURL('image/jpeg').split(',')[1]; }, [x, y, two]), 'base64') });
  const check = async (n, need) => {
    await p.waitForTimeout(250); await p.screenshot({ path: `/tmp/s/foto-${w}-${n}.png` });
    const r = await p.evaluate(() => { const d = document.querySelector('dialog'); const D = d.getBoundingClientRect(); const act = d.querySelector('.act').getBoundingClientRect(); const l = [...d.querySelectorAll('button,summary,.note')].filter((e) => !e.closest('.reihe') && e.getClientRects().length && !e.closest('details:not([open]) > div')).map((e) => { const q = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 30), cut: q.top < D.top || q.bottom > (e.closest('.act') ? D.bottom : act.top + 1) || q.left < D.left || q.right > D.right || e.scrollWidth > e.clientWidth + 1, w: q.width, h: q.height, note: e.className.includes('note') }; }); return { over: d.scrollHeight - d.clientHeight, side: d.scrollWidth - d.clientWidth, l }; });
    const cut = r.l.filter((x) => x.cut).map((x) => x.t); const small = r.l.filter((x) => !x.note && (x.w < 44 || x.h < 44)).map((x) => `${x.t} ${Math.round(x.w)}×${Math.round(x.h)}`); const miss = need.filter((x) => !r.l.some((y) => y.t.includes(x)));
    ok(r.over <= 1 && r.side <= 0 && !cut.length && !small.length && !miss.length, `${w}×${hh} ${n}${r.over > 1 ? `, ${r.over} px zu hoch` : ''}${cut.length ? ', abgeschnitten: ' + cut : ''}${small.length ? ', zu klein: ' + small : ''}${miss.length ? ', fehlt: ' + miss : ''}`);
  };
  const gallery = p.locator('dialog input[type=file][multiple][accept="image/*"]'); const src = ['Galerie', 'PDF', 'Weitere Angaben'];
  await btn('Foto oder PDF').tap(); await check('leer', ['Seite fotografieren', 'Schließen', ...src]);
  await gallery.setInputFiles(await pic(1600, 720)); await p.getByText('ist ein Querformat').waitFor(); await check('frage', ['Ja, teilen', 'Nein, eine Seite', 'Nächste Seite', 'Fertig: 1 Seite', 'Später', ...src]);
  await btn('Nein, eine Seite').tap(); await check('eine', ['Nächste Seite', 'Fertig: 1 Seite', ...src]);
  await gallery.setInputFiles(await pic(1600, 1100, true)); await p.locator('.shot').nth(1).waitFor(); await check('doppelt', ['Nächste Seite', 'Fertig:', ...src]);
  await gallery.setInputFiles(await Promise.all(Array.from({ length: 9 }, () => pic(700, 1000)))); await p.waitForFunction(() => document.querySelectorAll('.shot').length >= 11); await check('viele', ['Nächste Seite', 'Fertig: 1', ...src]);
  ok(await p.evaluate(() => { const s = document.querySelector('.reihe'); return s.lastElementChild.getBoundingClientRect().right <= s.getBoundingClientRect().right + 1; }), 'neueste Seite ist zu sehen'); const k = await p.locator('.shot').count();
  await p.locator('.shot').last().tap(); await btn('Seite entfernen').waitFor(); await p.waitForTimeout(200); ok(await p.locator('dialog').last().evaluate((d) => d.scrollHeight - d.clientHeight) <= 1, `${w}×${hh} Seite ansehen`); await p.screenshot({ path: `/tmp/s/foto-${w}-ansehen.png` }); await btn('Seite entfernen').tap(); await p.waitForFunction((k) => document.querySelectorAll('.shot').length === k, k - 1); await check('entfernt', ['1 Seite zurückholen', 'Nächste Seite', 'Fertig:', ...src]);
  await p.locator('dialog summary').tap(); await p.waitForTimeout(200); await p.screenshot({ path: `/tmp/s/foto-${w}-angaben.png` }); ok(await btn(/^Fertig/).isVisible(), 'mit Angaben bleibt „Fertig“ sichtbar'); await c.close();
}
console.log(bad ? `${bad} Fehler` : 'alles in Ordnung'); await b.close(); srv.kill(); process.exit(bad ? 1 : 0);
