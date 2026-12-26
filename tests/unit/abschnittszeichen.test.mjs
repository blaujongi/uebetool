import test from 'node:test'; import assert from 'node:assert/strict'; import { frames, blobs, choose, barAt } from '../../app/js/marks.js'; import { barsIn } from '../../app/js/ui/encircle.js'; import { decideAll, applyCount } from '../../app/js/barnumbers.js'; import { parseSections } from '../../app/js/core/sections.js'; import { parse } from '../fixtures/pieces.mjs'; import { renumber, numberAt, movements, lineStarts } from '../../app/js/core/model.js';
const page = () => { const s = parse(Array(54).fill('C4:1').join(' | ')); for (const i of [11, 16, 20, 24, 33, 41, 45, 49]) s.measures[i].sys = true; for (const i of [15, 23, 53]) s.measures[i].bar = 'final'; renumber(s); return s; }; const line = (s) => lineStarts(s).map((i) => s.measures[i].n); const START = [0, 11, 16, 20, 24, 33, 41, 45, 49]; const PRINT = [238, 249, 254, 258, 262, 271, 279, 283, 287];
const box = (l) => (l ? [l, 90] : null); const r = (digits, letters = null, kind = 'rahmen') => ({ kind, digits: box(digits), letters: box(letters) });
test('Rahmen: Rechteck ja, Notenlinien, Balken und offene Klammer nein', () => {
  const W = 300; const H = 120; const D = new Uint8Array(W * H); const ln = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) D[y * W + x] = 1; }; const u = 12;
  ln(40, 20, 90, 21); ln(40, 60, 90, 61); ln(40, 20, 41, 61); ln(89, 20, 90, 61); assert.deepEqual(frames(D, W, H, u).map((b) => [b.x, b.y]), [[40, 20]]);
  ln(130, 20, 180, 25); ln(130, 20, 131, 70); ln(179, 20, 180, 70); assert.equal(frames(D, W, H, u).length, 1); ln(200, 20, 290, 21); ln(200, 20, 201, 50); assert.equal(frames(D, W, H, u).length, 1); assert.equal(blobs(D, W, H, 6).length, 3);
});
test('Abschnittszeichen: Ziffern, Buchstaben, Titel und Einzelbuchstaben', () => {
  assert.deepEqual(choose([r('31', 'S'), r('32'), r(''), r('34')]), ['31', '32', '33', '34']); assert.deepEqual(choose([r('', 'A'), r('8', 'B'), r('', 'C')]), ['A', 'B', 'C']); assert.deepEqual(choose([r('', 'H'), r('', 'K')]), ['H', 'K']);
  assert.deepEqual(choose([r('', 'P', 'frei'), r('', 'V', 'frei')]), [null, null]); assert.deepEqual(choose([r('', 'A', 'frei'), r('', 'O', 'frei'), r('', 'B', 'frei'), r('', 'C', 'frei')]), ['A', null, 'B', 'C']); assert.deepEqual(choose([]), []);
});
test('Zeichen gehört zum Takt nach dem Taktstrich', () => {
  const b = [{ mi: 0, from: 350, to: 580 }, { mi: 1, from: 800, to: 800 }, { mi: 2, from: 1010, to: 1150 }, { mi: 3, from: null, to: null }, { mi: 10, from: 1819, to: 2045 }]; assert.equal(barAt(b, 1279, 17.4), 3); assert.equal(barAt(b, 1773, 17.4), 10); assert.equal(barAt(b, 300, 17.4), 0); assert.equal(barAt(b, 960, 17.4), 2);
});
test('Sätze zählen für sich', () => {
  let s = page(); assert.deepEqual(movements(s), [0, 16, 24]); applyCount(s, { ...decideAll(START, PRINT.map((n) => [n]), false, movements(s)), marks: [{ mi: 49, mark: '37' }, { mi: 41, mark: '36' }] }); assert.deepEqual(line(s), PRINT); assert.deepEqual([s.measures[16].no, s.measures[24].no], [254, 262]);
  // Ein Fehler im zweiten Satz verschiebt weder den ersten noch den dritten
  numberAt(s, 20, 259); assert.deepEqual(line(s), PRINT.map((n) => (n === 258 ? 259 : n))); numberAt(s, 16, 1); assert.deepEqual(line(s).slice(4), PRINT.slice(4)); assert.equal(s.measures[17].n, 2); assert.equal(s.measures[0].n, 238);
  const at = (t) => { const [x] = parseSections(t, s); return x.error || [x.from, x.to]; }; assert.deepEqual(at('287-288'), [49, 50]); assert.deepEqual(at('Abschnitt 37'), [49, 53]); assert.deepEqual(at('Abschnitt 36 bis 37'), [41, 53]); assert.match(at('37'), /Takt 37 gibt es nicht.*Abschnitt 37/); assert.match(at('Abschnitt 40'), /vorhanden: 36, 37/);
  // Von Hand: eine Zahl genügt, wenn noch nichts bekannt ist; Sätze, die neu bei 1 beginnen
  s = page(); numberAt(s, 49, 287); assert.deepEqual(line(s), PRINT); s = page(); numberAt(s, 24, 1); assert.deepEqual([s.measures[0].n, s.measures[23].n, s.measures[24].n, s.measures[53].n], [1, 24, 1, 30]);
  s = page(); const own = [[], [12], [], [5], [], [10], [18], [22], [26]]; applyCount(s, decideAll(START, own, false, movements(s))); assert.deepEqual([s.measures[24].n, s.measures[49].n], [1, 26]);
});
test('Einkreisen: Rechteck, freihand, unterstrichen, über Zeilen', () => {
  const bars = Array.from({ length: 12 }, (_, i) => ({ mi: i, sys: Math.floor(i / 4), x: 10 + (i % 4) * 100, w: 100, top: 50 + Math.floor(i / 4) * 120, bottom: 90 + Math.floor(i / 4) * 120 })); const R = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
  assert.deepEqual(barsIn(bars, R(105, 40, 325, 100), true), { from: 1, to: 2 }); assert.deepEqual(barsIn(bars, R(220, 60, 240, 70), true), { from: 2, to: 2 }); assert.deepEqual(barsIn(bars, R(220, 40, 120, 220), true), { from: 2, to: 5 }); assert.deepEqual(barsIn(bars, R(20, 160, 400, 320), true), { from: 4, to: 11 });
  const ring = Array.from({ length: 30 }, (_, i) => [210 + 115 * Math.cos((i / 30) * 6.283), 190 + 40 * Math.sin((i / 30) * 6.283)]); assert.deepEqual(barsIn(bars, ring), { from: 5, to: 6 }); assert.deepEqual(barsIn(bars, [[115, 100], [200, 102], [305, 101]]), { from: 1, to: 2 }); assert.equal(barsIn(bars, [[115, 600], [200, 602], [305, 601]]), null);
});
