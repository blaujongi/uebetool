import test from 'node:test'; import assert from 'node:assert/strict';
import { CATS, dayKey, addDays, weekOf, planned, practised, byCategory, copyItems, diary } from '../../app/js/core/plan.js';
test('Wochen laufen von Montag bis Sonntag, auch über Jahreswechsel und Zeitumstellung', () => {
  assert.deepEqual(weekOf('2026-12-31'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(weekOf('2027-01-03')[0], '2026-12-28'); assert.equal(addDays('2026-03-28', 2), '2026-03-30'); assert.equal(addDays('2026-10-24', 2), '2026-10-26');
});
test('Kategorien, Reihenfolge und Summen', () => {
  const l = [{ id: 1, cat: 'etuede', text: 'B', min: 20 }, { id: 2, cat: 'etuede', text: 'A', min: 10, time: '18:00', done: { at: 1, secs: 540 } }, { id: 3, cat: 'weg', text: 'C', min: 5 }];
  const g = byCategory(l, CATS); assert.deepEqual(g.map((x) => x.cat.name), ['Grundlagen', 'Technik', 'Etüden', 'Stücke', 'Weiteres']); assert.deepEqual(g[2].items.map((x) => x.id), [2, 1]); assert.equal(planned(l), 35); assert.equal(practised(l), 9);
});
test('Vorwoche übernehmen: ohne Haken und nichts doppelt', () => {
  const a = [{ id: 1, cat: 'grund', text: 'Töne', min: 10, done: { at: 1, secs: 60 } }, { id: 2, cat: 'etuede', text: 'Nr. 5', min: 20 }]; let n = 0;
  const c = copyItems(a, [{ id: 9, cat: 'etuede', text: 'Nr. 5', min: 20 }], () => 'n' + ++n); assert.deepEqual(c, [{ id: 'n1', cat: 'grund', text: 'Töne', min: 10 }]);
});
test('Übetagebuch: Kategorie aus dem Plan, Zeit nicht doppelt', () => {
  const at = new Date(2026, 11, 26, 18).getTime(); const k = dayKey(new Date(at));
  const days = { [k]: [{ id: 1, cat: 'etuede', text: 'Nr. 5', min: 20, piece: 'p', done: { at, secs: 1200 } }, { id: 2, cat: 'grund', text: 'offen', min: 5 }] };
  const [d] = diary(days, [{ piece: 'p', title: 'Nr. 5', at: at - 9, secs: 300 }, { piece: 'q', title: 'Anderes', at: at + 9, secs: 60 }]);
  assert.equal(d.secs, 1260); assert.deepEqual(d.entries.map((e) => [e.kind, e.cat]), [['lauf', 'etuede'], ['plan', 'etuede'], ['lauf', 'stueck']]);
});
