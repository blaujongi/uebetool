// Erzeugt die Beispiel-PDFs für tests/e2e/pdf.mjs und seite.mjs (braucht python3 mit pypdf und Pillow, pdftoppm). node tests/fixtures/pdfs.mjs [ordner]
import { chromium } from 'playwright-core'; import { spawn, execFileSync } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { parse } from './pieces.mjs'; import { renumber } from '../../app/js/core/model.js';
const dir = process.argv[2] || '/tmp/pdft'; mkdirSync(dir, { recursive: true }); const port = 8966; const srv = spawn('node', ['tools/serve.mjs', 'app', String(port)]); await new Promise((r) => setTimeout(r, 400));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const p = await (await b.newContext({ viewport: { width: 800, height: 1200 }, serviceWorkers: 'block', acceptDownloads: true })).newPage(); p.setDefaultTimeout(30000);
const s = parse(Array.from({ length: 22 }, (_, i) => (i % 3 ? 'E4:8 F4:8 G4:4 A4:4 C5:4' : 'C5:4 A4:4 F4:2')).join(' | '), {}); s.title = 'Seite sieben'; s.firstNumber = 267; renumber(s); s.measures[11].bar = 'double';
await p.goto(`http://localhost:${port}/`); const id = await p.evaluate(async (x) => { const D = await import('/js/data.js'); const a = D.newPiece(x); a.ink = { ...a.ink, score: [] }; await D.savePiece(a); return a.id; }, s);
await p.goto(`http://localhost:${port}/#/stueck/${id}/noten`); await p.waitForTimeout(700); await p.getByRole('button', { name: 'Menü' }).click(); await p.getByRole('button', { name: 'Drucken, PDF, MuseScore' }).click(); await p.locator('.blatt canvas').waitFor(); await p.waitForTimeout(300);
const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Als PDF speichern' }).click()]); await d.saveAs(dir + '/noten.pdf'); await b.close(); srv.kill();
execFileSync('pdftoppm', ['-r', '200', '-png', '-singlefile', dir + '/noten.pdf', dir + '/noten']);
execFileSync('python3', ['-c', `
import sys
from pypdf import PdfReader, PdfWriter
from PIL import Image
d = sys.argv[1]; page = PdfReader(d + '/noten.pdf').pages[0]
for name in ('viele', 'lang12'):
    w = PdfWriter()
    for i in range(12): w.add_page(page)
    w.write(d + '/' + name + '.pdf')
w = PdfWriter(); w.add_page(page); w.encrypt('geheim', algorithm='RC4-128'); w.write(d + '/geschuetzt.pdf')
im = Image.open(d + '/noten.png').convert('RGB'); im.save(d + '/scan.pdf', resolution=200); im.convert('RGBA').save(d + '/jpx.pdf', resolution=200)
open(d + '/kaputt.pdf', 'wb').write(b'%PDF-1.4\\nkaputt')
`, dir]);
console.log('fertig:', dir); process.exit(0);
