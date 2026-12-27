import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../../app/js/core/model.js'; import { buildTimeline, playOrder, clicks, pulse } from '../../app/js/core/timeline.js';
import { TempoClock } from '../../app/js/core/tempo.js'; import { transposePart, changeInstrument } from '../../app/js/core/transpose.js';
const Q = M.PPQ;
export const N = (s, b = 4, o = {}) => { const m = /^([A-G])(#|b|x|bb)?(\d)$/.exec(s); return M.newEvent({ p: [{ s: m[1], a: { '#': 1, b: -1, x: 2, bb: -2 }[m[2]] || 0, o: +m[3] }], dur: { b, d: o.d || 0, ...(o.t ? { t: o.t } : {}) }, ...Object.fromEntries(Object.entries(o).filter(([k]) => !['d', 't'].includes(k))) }); };
export const R = (b = 4, d = 0) => M.newEvent({ k: 'r', dur: { b, d } });
export function S(bars, tr = 0, time = { b: 4, bt: 4 }) { const s = M.newScore('T'); s.parts[0].tr = tr; s.measures = []; s.parts[0].m = []; M.addMeasures(s, bars.length, { time }); bars.forEach((ev, i) => { s.parts[0].m[i].v[0].ev = ev; }); return s; }

test('klingende Solltöne: Tuba, B-Klarinette, Horn in F, Oboe', () => {
  const c = (tr, n) => buildTimeline(S([[N(n, 1)]], tr)).notes[0].midis[0];
  assert.equal(c(0, 'F1'), 29); assert.equal(c(-2, 'C5'), 70); assert.equal(c(-7, 'C5'), 65); assert.equal(c(0, 'A4'), 69);
});
test('Oktavzeichen ändert nur den Klang', () => {
  assert.equal(buildTimeline(S([[N('C5', 1, { ott: 8 })]])).notes[0].midis[0], 84);
});
test('Haltebogen verbindet, auch über den Taktstrich; Bindebogen nicht', () => {
  const t = buildTimeline(S([[R(2), N('C4', 2, { tie: true })], [N('C4', 4), N('C4', 4, { sl: 1 }), N('D4', 4, { se: 1 }), R(4)]]));
  assert.deepEqual(t.notes.map((n) => [n.on / Q, n.dur / Q]), [[2, 3], [5, 1], [6, 1]]);
  assert.equal(t.notes[0].ids.length, 2); assert.equal(t.notes[1].art, 'legato'); assert.equal(t.notes[2].art, 'plain'); assert.equal(t.len, 8 * Q);
});
test('Triolen, Punktierung und Taktprüfung', () => {
  const tr = { n: 3, m: 2 };
  const s = S([[N('C4', 8, { t: tr }), N('D4', 8, { t: tr }), N('E4', 8, { t: tr }), N('F4', 4, { d: 1 }), N('G4', 8), R(4)], [N('C4', 2)]]);
  const t = buildTimeline(s); assert.deepEqual(t.notes.slice(0, 5).map((n) => n.on), [0, 3360, 6720, Q, 2.5 * Q]);
  const c = M.checkMeasures(s); assert.equal(c.length, 1); assert.equal(c[0].mi, 1); assert.match(c[0].why, /2 statt 4/);
});
test('Auftakt: Länge, Nummer und Klick vom Taktende', () => {
  const s = S([[N('C4')], [N('D4', 1)]]); s.measures[0].pickup = true; M.renumber(s);
  const t = buildTimeline(s); assert.equal(t.bars[1].start, Q); assert.deepEqual(s.measures.map((m) => m.n), [0, 1]);
  const c = clicks(t.bars); assert.equal(c.length, 5); assert.equal(c[0].beat, 3); assert.equal(c[0].strong, false); assert.equal(c[1].strong, true);
});
test('Alla breve und zusammengesetzte Taktarten', () => {
  const t = buildTimeline(S([[N('C4', 1)]])); assert.deepEqual(clicks(t.bars, 'h').map((c) => c.on / Q), [0, 2]);
  assert.equal(pulse({ b: 6, bt: 8 }).ticks, 1.5 * Q); assert.equal(pulse({ b: 3, bt: 8 }).ticks, Q / 2); assert.equal(pulse({ b: 2, bt: 2 }).ticks, 2 * Q);
  assert.equal(pulse({ b: 3, bt: 4 }, 'h').ticks, Q);
  assert.deepEqual(clicks(t.bars, 'q', '13').map((c) => c.strong), [true, false, true, false]);
});
test('Wiederholungen, Klammern, D.S. al Coda', () => {
  const mk = (n) => S(Array.from({ length: n }, () => [N('C4', 1)]));
  let s = mk(5); Object.assign(s.measures[1], { rs: true }); Object.assign(s.measures[2], { volta: [1], re: 2 }); s.measures[3].volta = [2];
  assert.deepEqual(playOrder(s, 0, 4, true), [0, 1, 2, 1, 3, 4]);
  s = mk(6); s.measures[1].segno = true; s.measures[2].toCoda = true; s.measures[4].jump = 'ds'; s.measures[5].coda = true;
  assert.deepEqual(playOrder(s, 0, 5, true), [0, 1, 2, 3, 4, 1, 2, 5]);
  s = mk(4); s.measures[1].fine = true; s.measures[3].jump = 'dc'; assert.deepEqual(playOrder(s, 0, 3, true), [0, 1, 2, 3, 0, 1]);
  s = mk(4); s.measures[1].re = 2; s.measures[3].re = 2; assert.deepEqual(playOrder(s, 0, 3, true), [0, 1, 0, 1, 2, 3, 2, 3]);
  assert.deepEqual(playOrder(s, 1, 2, false), [1, 2]);
});
test('Temposteigerung 40→140 in 240 s: Ziel, Mitte und Umkehrung', () => {
  const c = new TempoClock(10, 40); c.set(14, 140, 40, 240);
  assert.equal(c.bpm(13), 40); assert.ok(Math.abs(c.bpm(134) - 90) < 1e-9); assert.equal(c.bpm(254), 140); assert.equal(c.bpm(400), 140);
  for (const t of [10, 13.9, 14, 60, 200, 253.9, 254, 300]) assert.ok(Math.abs(c.time(c.ticks(t)) - t) < 1e-6, String(t));
  const q = c.ticks(254) / Q - c.ticks(14) / Q; assert.ok(Math.abs(q - 360) < 1e-6);
});
test('Tempo-Regler: Position bleibt stetig', () => { const c = new TempoClock(0, 60); c.set(5, 120); assert.equal(c.ticks(5) / Q, 5); assert.equal(c.ticks(6) / Q, 7); assert.equal(c.time(7 * Q), 6); });
test('Transposition und Instrumentenwechsel', () => {
  let s = S([[N('Bb4', 1)]], 0); s.parts[0].m[0].key = -2; changeInstrument(s, s.parts[0], -2, 'sound');
  let e = s.parts[0].m[0].v[0].ev[0]; assert.deepEqual(e.p[0], { s: 'C', a: 0, o: 5 }); assert.equal(s.parts[0].m[0].key, 0); assert.equal(buildTimeline(s).notes[0].midis[0], 70);
  changeInstrument(s, s.parts[0], -7, 'written'); e = s.parts[0].m[0].v[0].ev[0]; assert.deepEqual(e.p[0], { s: 'C', a: 0, o: 5 }); assert.equal(buildTimeline(s).notes[0].midis[0], 65);
  for (let k = -7; k <= 7; k++) for (let d = -11; d <= 11; d++) { s = S([[N('F#4', 2), N('Eb5', 2)]]); s.parts[0].m[0].key = k; const b = buildTimeline(s).notes.map((n) => n.midis[0]); transposePart(s, s.parts[0], d); assert.deepEqual(buildTimeline(s).notes.map((n) => n.midis[0]), b.map((x) => x + d)); assert.ok(Math.abs(s.parts[0].m[0].key) <= 7); }
});
test('Metronom im Stück: 7/8 und 5/4 nach Zählweise betont', () => { const bar = (b, bt) => [{ start: 0, len: (Q * 4 * b) / bt, time: { b, bt } }]; const lv = (...a) => clicks(...a).map((c) => c.level); assert.deepEqual(lv(bar(7, 8)), [3, 1, 2, 1, 2, 1, 1]); assert.deepEqual(lv(bar(7, 8).map((x) => ({ ...x, grp: [3, 2, 2] }))), [3, 1, 1, 2, 1, 2, 1]); assert.deepEqual(lv(bar(5, 4)), [3, 1, 1, 2, 1]); assert.deepEqual(lv(bar(4, 4)), [3, 2, 2, 2]); assert.deepEqual(lv(bar(6, 8)), [3, 2]); assert.deepEqual(lv(bar(7, 8), 'auto', 'equal'), [2, 2, 2, 2, 2, 2, 2]); });
