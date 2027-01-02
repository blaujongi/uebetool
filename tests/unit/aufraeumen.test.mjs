import test from 'node:test'; import assert from 'node:assert/strict'; import { align, merge, suggest, swapIn, turn } from '../../app/js/core/aufraeumen.js'; import { parse } from '../fixtures/pieces.mjs'; import { renumber } from '../../app/js/core/model.js';
const T = 'C D E F G A B'.split(' '); const line = (seed, n) => { let x = seed; const r = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648; return Array.from({ length: n }, () => Array.from({ length: 4 }, () => `${T[Math.floor(r() * 7)]}${4 + Math.floor(r() * 2)}:4`).join(' ')); };
let id = 0; const P = (title, bars, first = 1, secs = [], x = {}) => { const s = parse(bars.join(' | ')); s.title = title; s.firstNumber = first; Object.assign(s, x.score); delete x.score; renumber(s); return { id: 'p' + ++id, score: s, sections: secs, pages: ['a'], recs: [], ...x }; };
const W = line(7, 60);
test('Einzelnes Foto steckt im ganzen Stück, auch mit anderer Zählung und Lesefehlern', () => {
  const part = W.slice(20, 32); part[3] = 'C4:4 C4:4 C4:4 C4:4'; part[7] = part[7].replace(/^\S+/, 'C4:4'); const ganz = P('Bilder einer Schau', W, 200, [{ id: 'g', name: 'x', from: 0, to: 1 }]);
  const b = P('Bilder diner Schau', part, 1, [{ id: 's', name: 'Takt 2 - 3', from: 1, to: 2, hinweis: 'leise', set: { bpm: 60, q: 1 } }, { id: 't', name: 'Lauf', from: 5, to: 6 }], { score: { subtitle: '3. Park' } });
  const x = suggest([ganz, b]); assert.equal(x.length, 1); assert.equal(x[0].art, 'teil'); assert.equal(x[0].a, ganz); assert.ok(x[0].sicher); assert.equal(x[0].satz, '3. Park'); assert.equal(x[0].map[0], 20); assert.equal(x[0].map[11], 31);
  const was = JSON.stringify(b); assert.deepEqual(merge(x[0]), { neu: 2, ergaenzt: 0, offen: 0 }); assert.equal(JSON.stringify(b), was); const [, s, t] = ganz.sections; assert.deepEqual([s.from, s.to, s.hinweis, s.set.bpm, s.satz, t.name, t.from, t.to], [21, 22, 'leise', 60, '3. Park', 'Lauf', 25, 26]); assert.match(s.name, /221 - 222/); assert.notEqual(s.id, 's');
  assert.deepEqual(merge(x[0]), { neu: 0, ergaenzt: 0, offen: 0 });
  assert.deepEqual(suggest([ganz, b], [x[0].key]).map((y) => y.art), ['titel']);
});
test('Ein Foto ohne Abschnitte wird selbst zum Übeabschnitt', () => { const a = P('Lied', W, 1); const b = P('Lied', W.slice(5, 9), 6); const [x] = suggest([a, b]); merge(x); assert.deepEqual(a.sections.map((s) => [s.from, s.to]), [[5, 8]]); });
test('Zweimal dieselbe Seite: die vollständigere Fassung bleibt, umdrehen geht', () => {
  const a = P('Lied', W.slice(0, 22), 1, [{ id: 'a', name: 'A', from: 3, to: 4 }], { score: { composer: 'Ann BERG' } }); const b = P('Lied', W.slice(0, 21).concat('C4:4 C4:4 C4:4 C4:4'), 1); const [x, ...r] = suggest([a, b]); assert.equal(r.length, 0); assert.equal(x.art, 'doppelt'); assert.equal(x.a, a); const y = turn(x); merge(y); assert.equal(b.score.composer, 'Ann BERG'); assert.deepEqual(b.sections.map((s) => [s.from, s.to, s.name]), [[3, 4, 'A']]);
  const g = [{ items: [a.id, b.id] }, { items: ['z', a.id] }, { items: ['z'] }]; assert.equal(swapIn(g, b, a).length, 2); assert.deepEqual(g.map((q) => q.items), [[b.id], ['z', b.id], ['z']]);
});
test('Andere Noten: nur bei gleichen Takten ein vorsichtiger Hinweis, sonst keiner', () => {
  const V = line(99, 60); const a = P('Lied', W.slice(0, 22)); const b = P('Lied', V.slice(0, 22)); const [x] = suggest([a, b]); assert.equal(x.sicher, false); assert.deepEqual(suggest([a, P('Lied', V.slice(0, 12))]), []); assert.deepEqual(suggest([a, P('Anderes Lied', W.slice(0, 22))]), []); assert.deepEqual(suggest([a, { ...b, archiv: 1 }]), []); assert.ok(align(a.score, b.score).deckung < 0.3);
});
test('Zählung prüfen, bis sie verglichen ist', () => { const a = P('Lied', W, 1, [], { pages: ['a', 'b'] }); a.score.measures[30].page = true; assert.deepEqual(suggest([a]).map((x) => x.art), ['zahlen']); a.score.gezaehlt = 1; assert.deepEqual(suggest([a]), []); });
