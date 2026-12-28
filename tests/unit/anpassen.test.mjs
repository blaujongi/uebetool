import test from 'node:test'; import assert from 'node:assert/strict';
import { planFor, adapt, keyOf, phrases, fitting, isOriginal, sourceMark } from '../../app/js/core/anpassen.js'; import { newEvent, uid, renumber, writtenMidi, contexts, clone, checkMeasures } from '../../app/js/core/model.js'; import { PROFILES } from '../../app/js/practice/profiles.js';
const P = (id) => ({ id, ...PROFILES[id] });
/** Takte als Text: „c4/8“ = Ton, Oktave, Notenwert; r = Pause; ( ) Bogen */
export function sheet(bars, { key = 0, clef = { s: 'G', l: 2 }, tr = 0, inst = '' } = {}) {
  const ev = (t) => { const [, sl, n, a, o, d, se] = /^(\(?)([a-gr])([#b]?)(\d?)\/(\d+)(\)?)$/.exec(t); return newEvent({ ...(n === 'r' ? { k: 'r' } : { p: [{ s: n.toUpperCase(), a: a === '#' ? 1 : a === 'b' ? -1 : 0, o: +o }] }), dur: { b: +d, d: 0 }, ...(sl ? { sl: 1 } : {}), ...(se ? { se: 1 } : {}) }); };
  const s = { schema: 1, id: uid('s'), title: 'Bindeübung', composer: '', parts: [{ id: uid('p'), name: 'X', inst, tr, staves: 1, clefs: [clef], m: bars.map((b, i) => ({ ...(i ? {} : { key }), v: [{ st: 0, ev: b.split(' ').map(ev) }] })) }], measures: bars.map((_, i) => ({ id: uid('m'), ...(i ? {} : { time: { b: 4, bt: 4 } }) })) }; renumber(s); return s;
}
const hs = (s) => s.parts[0].m.flatMap((m) => m.v[0].ev).filter((e) => e.k === 'n').map((e) => writtenMidi(e.p[0])); const kl = P('klarinette'); const R = [52, 89];
const scale = ['c4/8 d4/8 e4/8 f4/8 g4/8 a4/8 b4/8 c5/8', 'c5/4 g4/4 e4/4 c4/4'];

test('Transponieren: Abstände, Vorzeichen und Original bleiben', () => {
  const s = sheet(scale, { inst: 'klarinette', tr: kl.tr }); const before = JSON.stringify(s); const h0 = hs(s);
  for (const f of [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1]) { const pl = planFor(s, kl, R, { f }); assert.equal(pl.art, 'passt'); const x = adapt(s, kl, pl); const h = hs(x); assert.ok(h.every((m, i) => m - h0[i] === h[0] - h0[0]), 'gleiche Abstände'); assert.equal(contexts(x, x.parts[0])[0].key, f); assert.ok((h[0] - (60 + 7 * f)) % 12 === 0); assert.ok(Math.abs(pl.semis) <= 6); assert.ok(x.parts[0].m[0].v[0].ev.every((e) => Math.abs(e.p[0].a) <= 1)); assert.equal(checkMeasures(x).length, 0); assert.deepEqual(x.measures.map((m) => m.id), s.measures.map((m) => m.id)); }
  assert.equal(JSON.stringify(s), before); assert.ok(isOriginal(s, kl, planFor(s, kl, R, { f: 0 })));
});
test('Moll wird am Schluss erkannt', () => { assert.equal(keyOf(sheet(['a4/4 c5/4 e5/4 a4/4'])).mode, 'moll'); assert.equal(keyOf(sheet(scale)).mode, 'dur'); });
test('Ganze Übung wechselt die Oktave, wenn sie dann passt', () => { const s = sheet(scale); const pl = planFor(s, kl, [65, 89], { f: 0 }); assert.equal(pl.art, 'passt'); assert.equal(pl.semis, 12); assert.equal(planFor(s, kl, R, { f: 0, lage: 'tief' }).semis, -12); assert.equal(planFor(s, kl, R, { f: 0, lage: 'tief' }).art, 'nicht'); });
test('Sonst wechseln ganze Phrasen, nie einzelne Töne', () => {
  const s = sheet(['c4/4 e4/4 g4/4 r/4', 'c5/4 e5/4 g5/4 r/4', 'c6/4 e6/4 g6/4 r/4', 'c5/4 e5/4 g5/4 r/4']); const pl = planFor(s, kl, [58, 84]); assert.equal(pl.art, 'phrasen'); assert.deepEqual(pl.moved, [{ from: 2, to: 3, okt: -1 }]); assert.equal(pl.out, 0);
  const x = adapt(s, kl, pl); assert.ok(hs(x).every((m) => m >= 58 && m <= 84)); const a = hs(s); const b = hs(x); for (let i = 0; i < 12; i += 3) assert.equal(new Set([0, 1, 2].map((k) => b[i + k] - a[i + k])).size, 1);
});
test('Unter einem Bogen und ohne Pause wird nicht geteilt', () => {
  const s = sheet(['(c4/4 e4/4 g4/4 c5/4', 'e5/4 g5/4 c6/4 e6/4', 'g6/4 e6/4 c6/4 g5/4)']); assert.equal(phrases(s, s.parts[0]).length, 1); const pl = planFor(s, kl, [58, 84]); assert.equal(pl.art, 'nicht'); assert.ok(pl.out > 0); assert.equal(pl.shifts, null); assert.equal(fitting(s, kl, [58, 84]).length, 0);
});
test('Vorschlag nennt passende Tonarten', () => { const s = sheet(['c4/4 g4/4 c5/4 g5/4', 'c6/4 g5/4 c5/4 c4/4']); const l = fitting(s, kl, [62, 88]); assert.ok(l.includes(2) && !l.includes(0)); assert.ok(l.every((f) => planFor(s, kl, [62, 88], { f }).out === 0)); });
test('Anderes Instrument: Schlüssel und Lage passen dazu', () => { const tu = P('tuba'); const s = sheet(scale, { inst: 'klarinette', tr: kl.tr }); const T = [tu.range[0] - (tu.tr || 0), tu.range[1] - (tu.tr || 0)]; const pl = planFor(s, tu, T, { f: -1 }); assert.equal(pl.art, 'passt'); const x = adapt(s, tu, pl); assert.equal(x.parts[0].clefs[0].s, 'F'); assert.equal(x.parts[0].inst, 'tuba'); assert.ok(hs(x).every((m) => m >= T[0] && m <= T[1])); });
test('Tonartwechsel im Blatt wandern mit', () => { const s = sheet([...scale, 'd4/4 f#4/4 a4/4 d5/4']); s.parts[0].m[2].key = 2; const x = adapt(s, kl, planFor(s, kl, R, { f: 6 })); const k = contexts(x, x.parts[0]).map((c) => c.key); assert.deepEqual(k, [6, 6, -4]); assert.equal(hs(x)[12] - hs(x)[0], hs(s)[12] - hs(s)[0]); });
test('Geändertes Original wird erkannt', () => { const s = sheet(scale); const a = sourceMark(s, kl); const t = clone(s); t.parts[0].m[0].v[0].ev[0].p[0].o = 5; assert.notEqual(a, sourceMark(t, kl)); });
test('Alle Teststücke, alle Instrumente, alle Tonarten: Abstände, Taktlängen und Umfang stimmen', async () => {
  const F = await import('../fixtures/pieces.mjs'); let n = 0; const all = Object.values(F.pieces).map((x) => (typeof x === 'function' ? x() : x)).map((x) => x.score || x).filter((s) => s?.parts); assert.ok(all.length > 3);
  for (const s of all) for (const id of Object.keys(PROFILES)) { const p = P(id); if (p.pitched === false) continue; const R = [p.range[0] - (p.tr || 0), p.range[1] - 4 - (p.tr || 0)]; const bad = checkMeasures(s).length; for (const f of [0, 6, -5, 3]) { const pl = planFor(s, p, R, { f, pi: 0 }); const x = adapt(s, p, pl, { pi: 0 }); n++; const ev = (q) => q.parts[0].m.flatMap((m) => m.v.filter((v) => (p.staves || 1) > 1 || !v.st).flatMap((v) => v.ev)); const a = ev(s); const b = ev(x); assert.equal(a.length, b.length); const d = a.flatMap((e, i) => (e.p || []).map((q, j) => writtenMidi(b[i].p[j]) - writtenMidi(q) - pl.semis)); assert.ok(d.every((y) => y % 12 === 0), 'nur Oktaven'); if (!pl.shifts) assert.ok(d.every((y) => !y)); assert.ok(checkMeasures(x).length <= bad); assert.ok(contexts(x, x.parts[0]).every((c) => Math.abs(c.key) <= 7)); assert.ok(x.parts[0].m.length === x.measures.length); } }
  assert.ok(n > 100);
});
