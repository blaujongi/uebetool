import test from 'node:test'; import assert from 'node:assert/strict'; import { parse } from '../fixtures/pieces.mjs'; import { renumber, checkMeasures, PPQ } from '../../app/js/core/model.js'; import * as T from '../../app/js/core/striche.js'; import { groupsOf } from '../../app/js/core/groups.js'; import { exportMusicXml, importMusicXml } from '../../app/js/core/musicxml.js';
const Q = PPQ; const V = 'C4:4 D4:4 E4:4 F4:4'; const D = 'G4:4 A4:4 B4:4';
/** 62 = 4+3, 63 = 4+3, 64 ganz */
const piece = () => { const s = parse([V, D, V, D, V + ' ' + D].join(' | ')); s.measures[0].time = { b: 7, bt: 4 }; s.firstNumber = 62; s.measures[4].no = 64; s.measures[3].sys = true; renumber(s); return s; };
const notes = (s) => s.parts[0].m.flatMap((m) => m.v[0].ev).filter((e) => e.k === 'n').map((e) => e.p[0].s + e.p[0].o).join(' '); const nums = (s) => s.measures.map((m) => m.n).join(' ');
test('zerteilte Takte finden und verbinden, Zählung stimmt danach', () => {
  const s = piece(); assert.equal(nums(s), '62 63 64 65 64'); assert.deepEqual(T.falseBars(s), [0, 2]); assert.equal(T.splitLabel(s, 0), '4+3'); const before = notes(s);
  for (const mi of [2, 0]) assert.equal(typeof T.joinBars(s, mi, true), 'object'); assert.equal(nums(s), '62 63 64'); assert.equal(notes(s), before); assert.deepEqual(checkMeasures(s), []); assert.deepEqual(s.measures[0].dash, [4 * Q]); assert.deepEqual(groupsOf(s)[0], { g: [4, 3], from: 'hand' }); assert.equal(s.measures[2].sys, true); assert.equal(s.measures[1].sys, undefined);
});
test('ganz entfernen ohne Linie; Linie und Strich lassen sich tauschen', () => { const s = piece(); T.joinBars(s, 0, false); assert.equal(s.measures[0].dash, undefined); T.joinBars(s, 1, true); const a = notes(s); const r = T.splitBar(s, 1, 4 * Q); assert.equal(typeof r, 'object'); assert.equal(s.measures.length, 4); assert.equal(s.parts[0].m[1].v[0].ev.length, 4); assert.equal(notes(s), a); T.joinBars(s, 1, true); T.dropDash(s, 1, 4 * Q); assert.equal(s.measures[1].dash, undefined); assert.equal(s.measures[1].grp, undefined); assert.match(T.splitBar(s, 1, 3.5 * Q), /klingt eine Note/); });
test('Pausentakte, eigene Taktart, Wiederholung', () => {
  const s = parse('R | R | ' + V, {}); const full = s.parts[0].m[0].v[0].ev[0]; assert.ok(full.full); T.joinBars(s, 0); assert.equal(s.measures.length, 2); assert.equal(s.parts[0].m[0].v[0].ev.length, 1); 
  const t = parse([V, D, V].join(' | ')); t.measures[1].time = { b: 3, bt: 4 }; t.measures[2].time = { b: 4, bt: 4 }; T.joinBars(t, 0, true); assert.deepEqual(t.measures[0].time, { b: 7, bt: 4 }); assert.deepEqual(checkMeasures(t), []); assert.deepEqual(t.measures[0].dash, [4 * Q]);
  const u = piece(); u.measures[0].re = 2; assert.match(T.joinBars(u, 0), /Wiederholung/); assert.equal(u.measures.length, 5); assert.ok(!T.falseBars(u).includes(0));
});
test('Übeabschnitte rücken mit', () => {
  const s = piece(); const ids = s.measures.map((m) => m.id); const moves = [2, 0].map((mi) => T.joinBars(s, mi, true)); const go = (r) => T.moveSpan(r, ids, s, moves);
  assert.deepEqual(go({ from: 0, to: 1 }), { from: 0, to: 0 }); assert.deepEqual(go({ from: 1, to: 3 }), { from: 0, to: 1, fromAt: 4 * Q }); assert.deepEqual(go({ from: 0, to: 2 }), { from: 0, to: 1, toAt: 3 * Q }); assert.deepEqual(go({ from: 3, to: 3, fromAt: Q, toAt: 2 * Q }), { from: 1, to: 1, fromAt: 5 * Q, toAt: 6 * Q }); assert.deepEqual(go({ from: 4, to: 4 }), { from: 2, to: 2 });
  const ids2 = s.measures.map((m) => m.id); const r = T.splitBar(s, 0, 4 * Q); assert.deepEqual(T.moveSpan({ from: 0, to: 0 }, ids2, s, [r]), { from: 0, to: 1 }); assert.deepEqual(T.moveSpan({ from: 0, to: 1, fromAt: 4 * Q }, ids2, s, [r]), { from: 1, to: 2 });
});
test('MusicXML behält die gestrichelte Linie', () => { const s = piece(); T.joinBars(s, 0, true); const x = exportMusicXml(s); assert.match(x, /<bar-style>dashed/); const r = importMusicXml(x); assert.deepEqual(r.measures[0].dash, [4 * Q]); assert.equal(r.measures[1].dash, undefined); });
