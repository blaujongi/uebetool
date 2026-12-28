import test from 'node:test'; import assert from 'node:assert/strict';
import { newScore, newEvent, PPQ } from '../../app/js/core/model.js'; import { parseSections } from '../../app/js/core/sections.js'; import { buildTimeline, clicks } from '../../app/js/core/timeline.js'; import { rangeName, sectionLabel, pieceName } from '../../app/js/core/naming.js'; import { beatName, covers, endTick, nudge, onsets } from '../../app/js/core/stelle.js';
/** 8 Takte 4/4: Achtel c d e f g a h c */
function piece(b = 4, bt = 4) { const s = newScore('Stück'); const one = s.measures[0]; one.time = { b, bt }; const n = (b * 8) / bt; s.measures = Array.from({ length: 8 }, (_, i) => ({ ...(i ? {} : one), n: i + 1 })); s.parts[0].m = s.measures.map(() => ({ v: [{ st: 0, ev: Array.from({ length: n }, (_, k) => newEvent({ k: 'n', dur: { b: 8, d: 0 }, p: [{ s: k % 7, a: 0, o: 4 }] })) }] })); return s; }
const E8 = PPQ / 2; const S = piece(); const one = (t, s = S) => { const [x, y] = parseSections(t, s); assert.equal(y, undefined, t); assert.equal(x.error, undefined, `${t}: ${x.error}`); const { src, ...r } = x; void src; return r; };
test('Zählzeiten eintippen', () => {
  const r = { from: 3, to: 5, fromAt: 3 * E8, toAt: 4 * E8 };
  for (const t of ['Takt 4, Zählzeit 2 und bis Takt 6, Zählzeit 3', '4:2+ - 6:3', '4:2 und bis 6:3', 'Takt 4 (ab 2 und) - 6 (bis 3)', 'ab Takt 4 Schlag 2 + bis 6 Schlag 3', 'Zählzeit 2 und in Takt 4 bis Zählzeit 3 in Takt 6', 'Takt 4, Zähltzeit zwei und bis Takt 6 auf Zählzeit 3']) assert.deepEqual(one(t), r, t);
  assert.deepEqual(one('ab Takt 4, Zählzeit 2 und'), { from: 3, to: 7, fromAt: 3 * E8 }); assert.deepEqual(one('Takt 4, Zählzeit 2 und'), { from: 3, to: 3, fromAt: 3 * E8 });
  assert.deepEqual(one('Takt 4, Zählzeit 2 bis Zählzeit 3 und'), { from: 3, to: 3, fromAt: 2 * E8, toAt: 5 * E8 }); assert.deepEqual(one('Zählzeit 2 bis 3 in Takt 5'), { from: 4, to: 4, fromAt: 2 * E8, toAt: 4 * E8 });
  assert.deepEqual(one('Takt 4 (2 und - 4)'), { from: 3, to: 3, fromAt: 3 * E8, toAt: 6 * E8 }); assert.deepEqual(one('Takt 4 (bis 3)'), { from: 3, to: 3, toAt: 4 * E8 }); assert.deepEqual(one('4 bis 6:3'), { from: 3, to: 5, toAt: 4 * E8 });
  assert.deepEqual(one('Takt 4, Zählzeit 1 bis Takt 6, Zählzeit 4 und'), { from: 3, to: 5 }); assert.deepEqual(one('4:2+-6:3'), r); assert.deepEqual(one('3-5'), { from: 2, to: 4 });
  assert.match(parseSections('Takt 4, Zählzeit 5', S)[0].error, /Takt 4 hat die Zählzeiten 1 bis 4/); assert.match(parseSections('4:3 bis 4:1', S)[0].error, /vor dem Anfang/);
  assert.equal(parseSections('3-4, 6:2 bis 7', S).length, 2); assert.equal(parseSections('Takt 3 und 4', S).length, 1);
});
test('Namen lassen sich wieder eintippen', () => {
  for (const r of [{ from: 3, to: 5, fromAt: 3 * E8, toAt: 4 * E8 }, { from: 3, to: 3, fromAt: E8, toAt: 3 * E8 }, { from: 3, to: 3, toAt: E8 }, { from: 3, to: 3, fromAt: E8 }, { from: 1, to: 6, fromAt: E8 }]) assert.deepEqual(one(rangeName(S, r.from, r.to, r)), r);
  const x = { from: 3, to: 5, fromAt: 3 * E8, toAt: 4 * E8 }; assert.equal(rangeName(S, 3, 5, x), 'Takt 4 (ab 2 und) - 6 (bis 3)'); assert.equal(sectionLabel(S, { ...x, name: pieceName(S, 3, 5, x) }).main, 'Takt 4 (ab 2 und) - 6 (bis 3)'); assert.equal(sectionLabel(S, { ...x, name: 'Übergang' }).main, 'Übergang'); assert.equal(beatName(S, 0, PPQ / 4), '1 e'); assert.equal(beatName(S, 0, PPQ + PPQ / 3), '2 Triole 2');
});
test('Zeitachse beginnt und endet mitten im Takt', () => {
  const o = { from: 3, to: 5, fromAt: 3 * E8, toAt: 4 * E8 }; const t = buildTimeline(S, o); assert.equal(t.notes.length, 5 + 8 + 5); assert.equal(t.notes[0].on, 0); assert.equal(t.notes[0].mi, 3); assert.equal(t.len, 18 * E8); assert.equal(t.notes.at(-1).on, 17 * E8); assert.deepEqual(t.bars.map((b) => b.start), [0, 5 * E8, 13 * E8]);
  const c = clicks(t.bars); assert.deepEqual(c.slice(0, 4).map((x) => [x.on / E8, x.beat]), [[1, 2], [3, 3], [5, 0], [7, 1]]); assert.ok(!c[0].strong && c[2].strong);
  const p = buildTimeline(S, { ...o, toAt: 3 * E8, pad: PPQ }); assert.equal(p.len % PPQ, 0); const q = buildTimeline(S, { ...o, pad: PPQ }); assert.equal(q.len, 18 * E8);
  const b = buildTimeline(S, { from: 2, to: 2, fromAt: 2 * E8, toAt: 3 * E8 }); assert.equal(b.notes.length, 2); assert.equal(b.len, 2 * E8); assert.deepEqual(buildTimeline(S, { from: 1, to: 2 }), buildTimeline(S, { from: 1, to: 2, fromAt: null, toAt: null }));
});
test('Verschieben und Vergleichen', () => {
  assert.deepEqual(onsets(S, 0).length, 8); assert.equal(endTick(S, 0, null), 8 * E8); assert.equal(endTick(S, 0, 7 * E8), 8 * E8); assert.deepEqual(nudge(S, { from: 3, to: 5 }, 'a', 1), { from: 3, to: 5, fromAt: E8 }); assert.deepEqual(nudge(S, { from: 3, to: 5 }, 'a', -1), { from: 2, to: 5, fromAt: 7 * E8 }); assert.deepEqual(nudge(S, { from: 3, to: 5 }, 'z', -1), { from: 3, to: 5, toAt: 6 * E8 }); assert.deepEqual(nudge(S, { from: 3, to: 5, toAt: 6 * E8 }, 'z', 1), { from: 3, to: 5 }); assert.deepEqual(nudge(S, { from: 3, to: 5 }, 'z', 1), { from: 3, to: 6, toAt: 0 }); const r = { from: 3, to: 3, fromAt: E8, toAt: E8 }; assert.equal(nudge(S, r, 'a', 1), r);
  assert.ok(covers({ from: 3, to: 5 }, { from: 3, to: 5, fromAt: E8 })); assert.ok(!covers({ from: 3, to: 5, fromAt: E8 }, { from: 3, to: 5 }));
});
test('Auftakt und 6/8 zählen richtig', () => { const s = piece(6, 8); assert.deepEqual(one('Takt 2, Zählzeit 4 bis Takt 3, Zählzeit 2', s), { from: 1, to: 2, fromAt: 3 * E8, toAt: E8 }); assert.deepEqual(clicks(buildTimeline(s, { from: 1, to: 2, fromAt: 3 * E8 }).bars).map((x) => x.on / E8), [0, 3, 6]); });
test('Angefangene Takte bleiben ganz, davor und danach klickt nur das Metronom', () => {
  const t = buildTimeline(S, { from: 3, to: 5, fromAt: 3 * E8, toAt: 3 * E8, fill: true }); assert.equal(t.len, 24 * E8); assert.deepEqual(t.bars.map((b) => b.start), [0, 8 * E8, 16 * E8]); assert.equal(t.notes.length, 5 + 8 + 4); assert.equal(t.notes[0].on, 3 * E8); assert.equal(t.notes.at(-1).on, 19 * E8);
  const c = clicks(t.bars); assert.equal(c.length, 12); assert.deepEqual(c.filter((x) => x.fill).map((x) => x.on / E8), [0, 2, 20, 22]); assert.ok(!clicks(buildTimeline(S, { from: 3, to: 5, fill: true }).bars).some((x) => x.fill));
});
