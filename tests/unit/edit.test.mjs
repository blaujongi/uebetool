import test from 'node:test'; import assert from 'node:assert/strict'; import * as E from '../../app/js/core/edit.js'; import { parse } from '../fixtures/pieces.mjs'; import { checkMeasures, rangeHash } from '../../app/js/core/model.js'; import { buildTimeline } from '../../app/js/core/timeline.js'; import { PPQ } from '../../app/js/core/model.js';
const ev = (s, m, i) => s.parts[0].m[m].v[0].ev[i]; const sig = (s) => buildTimeline(s).notes.map((n) => [n.on / PPQ, n.dur / PPQ, ...n.midis].join(' '));
test('Dauer ändern hält den Takt voll; Änderung kommt in der Zeitachse an', () => {
  const s = parse('C4:4 D4:4 E4:4 F4:4 | G4:1'); const h = rangeHash(s, 0, 0, 1); assert.equal(E.setDuration(s, ev(s, 0, 0).id, { b: 8, d: 0 }), null); assert.deepEqual(checkMeasures(s), []); assert.equal(sig(s)[0], '0 0.5 60'); assert.equal(E.setDuration(s, ev(s, 0, 0).id, { b: 2, d: 0 }), null); assert.deepEqual(checkMeasures(s), []); assert.deepEqual(sig(s).slice(0, 2), ['0 2 60', '2 1 64']); assert.notEqual(rangeHash(s, 0, 0, 1), h); assert.match(E.setDuration(s, ev(s, 0, 2).id, { b: 1, d: 0 }), /passt nicht/);
});
test('Triole setzen und auflösen', () => { const s = parse('C4:4 D4:4 E4:2'); E.makeTuplet(s, ev(s, 0, 0).id); assert.deepEqual(checkMeasures(s), []); assert.equal(buildTimeline(s).notes.length, 5); E.makeTuplet(s, ev(s, 0, 1).id); assert.deepEqual(checkMeasures(s), []); });
test('Einfügen, Entfernen, Pause, Tonhöhe, Haltebogen', () => {
  const s = parse('C4:4 D4:4 E4:4 F4:4 | F4:4 r:2.', { key: 1 }); const id = E.insertBeside(s, ev(s, 0, 0).id); assert.equal(checkMeasures(s).length, 1); E.removeEvent(s, id); assert.deepEqual(checkMeasures(s), []); E.moveStep(s, ev(s, 0, 2).id, null, 1); assert.deepEqual(ev(s, 0, 2).p[0], { s: 'F', a: 1, o: 4 }); E.toggleRest(s, ev(s, 0, 1).id); assert.equal(buildTimeline(s).notes.length, 4); assert.equal(E.toggleTie(s, ev(s, 0, 3).id), null); assert.equal(buildTimeline(s).notes.length, 3); assert.match(E.toggleTie(s, ev(s, 0, 0).id), /gleiche/);
});
test('Takte löschen erhält Taktart und Tonart', () => { const s = parse('C4:1 | D4:1 | E4:1', { key: 2 }); E.deleteMeasures(s, 0, 0); assert.deepEqual(s.measures[0].time, { b: 4, bt: 4 }); assert.equal(s.parts[0].m[0].key, 2); assert.equal(s.measures[0].n, 1); });
test('Vorhandene Noten zur Triole: alle Töne bleiben, der Takt geht auf', () => {
  const s = parse('G4:2. G4:8 G4:16 G4:16 | C4:2. G4:8 C4:16 D4:16 C4:16'); const ids = [2, 3, 4].map((i) => ev(s, 1, i).id); assert.equal(checkMeasures(s).length, 1); assert.equal(E.groupTuplet(s, ids), null); assert.deepEqual(checkMeasures(s), []);
  assert.deepEqual([2, 3, 4].map((i) => ev(s, 1, i).p[0].s), ['C', 'D', 'C']); assert.equal(new Set([2, 3, 4].map((i) => ev(s, 1, i).dur.t.g)).size, 1); E.placeTuplet(s, ids[1], -1); assert.ok(ids.every((id, i) => ev(s, 1, i + 2).dur.t.pos === -1)); E.ungroupTuplet(s, ids[1]); assert.equal(ev(s, 1, 4).dur.t, undefined); assert.equal(s.parts[0].m[1].v[0].ev.length, 5);
  assert.deepEqual(E.rangeIds(s, ids[2], ids[0]), ids); assert.match(E.groupTuplet(s, [ids[0], ids[2]]), /direkt aufeinander/); assert.match(E.groupTuplet(s, [ids[0]]), /selben Takt/);
});
test('Sextole aus Achtel und vier Sechzehnteln', () => {
  const s = parse('C4:8 D4:16 E4:16 F4:16 G4:16 C4:2.'); const ids = [0, 1, 2, 3, 4].map((i) => ev(s, 0, i).id); assert.equal(checkMeasures(s).length, 1); assert.deepEqual(E.tupletChoices(s.parts[0].m[0].v[0].ev.slice(0, 5)), [6, 3]); assert.equal(E.groupTuplet(s, ids), null); assert.deepEqual(checkMeasures(s), []);
  assert.deepEqual(s.parts[0].m[0].v[0].ev.slice(0, 5).map((e) => [e.dur.b, e.dur.t.n, e.dur.t.m]), [[8, 6, 4], [16, 6, 4], [16, 6, 4], [16, 6, 4], [16, 6, 4]]); assert.deepEqual(sig(s).slice(0, 3).map((x) => x.split(' ').map((v) => (+v).toFixed(2)).join(' ')), ['0.00 0.33 60.00', '0.33 0.17 62.00', '0.50 0.17 64.00']); E.groupTuplet(s, ids, 3); assert.equal(ev(s, 0, 0).dur.t.n, 3); assert.deepEqual(checkMeasures(s), []);
});
test('Triole aus falsch gelesenen und gemischten Werten; alte Gruppe wird ersetzt', () => {
  const s = parse('C4:2. G4:8 C4:16 D4:32 C4:32 | C4:2 D4:4 E4:4 F4:8'); E.groupTuplet(s, [2, 3, 4].map((i) => ev(s, 0, i).id)); assert.equal(checkMeasures(s).filter((c) => c.mi === 0).length, 0); assert.equal(ev(s, 0, 3).dur.b, 16);
  E.groupTuplet(s, [2, 3].map((i) => ev(s, 1, i).id)); assert.deepEqual([ev(s, 1, 2).dur.t.n, ev(s, 1, 2).dur.b, ev(s, 1, 3).dur.b], [3, 4, 8]); assert.deepEqual(checkMeasures(s), []);
  const q = parse('C4:4 D4:8 E4:8 F4:2'); E.makeTuplet(q, ev(q, 0, 0).id); E.groupTuplet(q, [2, 3, 4].map((i) => ev(q, 0, i).id)); assert.equal(ev(q, 0, 0).dur.t, undefined); assert.equal(ev(q, 0, 2).dur.t.n, 3);
});
