import test from 'node:test'; import assert from 'node:assert/strict';
import { CATS, dayKey, addDays, weekOf, planned, practised, byCategory, copyItems, diary, spread, timeline, sessionsOf, itemsIn } from '../../app/js/core/plan.js';
test('Wochen laufen von Montag bis Sonntag, auch über Jahreswechsel und Zeitumstellung', () => {
  assert.deepEqual(weekOf('2026-12-31'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(weekOf('2027-01-03')[0], '2026-12-28'); assert.equal(addDays('2026-03-28', 2), '2026-03-30'); assert.equal(addDays('2026-10-24', 2), '2026-10-26');
});
test('Kategorien, Reihenfolge und Summen', () => {
  const l = [{ id: 1, cat: 'etuede', text: 'B', min: 20 }, { id: 2, cat: 'etuede', text: 'A', min: 10, time: '18:00', done: { at: 1, secs: 540 } }, { id: 3, cat: 'weg', text: 'C', min: 5 }];
  const g = byCategory(l, CATS); assert.deepEqual(g.map((x) => x.cat.name), ['Grundlagen (Klang und Intonation)', 'Grundlagen (Technik)', 'Solostücke', 'Etüden', 'Weiteres']); assert.deepEqual(g[3].items.map((x) => x.id), [2, 1]); assert.equal(planned(l), 35); assert.equal(practised(l), 9);
});
test('Vorwoche übernehmen: ohne Haken und nichts doppelt', () => {
  const a = [{ id: 1, cat: 'grund', text: 'Töne', min: 10, done: { at: 1, secs: 60 } }, { id: 2, cat: 'etuede', text: 'Nr. 5', min: 20 }]; let n = 0;
  const c = copyItems(a, [{ id: 9, cat: 'etuede', text: 'Nr. 5', min: 20 }], () => 'n' + ++n); assert.deepEqual(c, [{ id: 'n1', cat: 'grund', text: 'Töne', min: 10 }]);
});
test('Übetagebuch: Kategorie aus dem Plan, Zeit nicht doppelt', () => {
  const at = new Date(2026, 11, 26, 18).getTime(); const k = dayKey(new Date(at));
  const days = { [k]: [{ id: 1, cat: 'etuede', text: 'Nr. 5', min: 20, piece: 'p', done: { at, secs: 1200 } }, { id: 2, cat: 'grund', text: 'offen', min: 5 }] };
  const [d] = diary(days, [{ piece: 'p', title: 'Nr. 5', at: at - 9, secs: 300 }, { piece: 'q', title: 'Anderes', at: at + 9, secs: 60 }]);
  assert.equal(d.secs, 1260); assert.deepEqual(d.entries.map((e) => [e.kind, e.cat]), [['lauf', 'etuede'], ['plan', 'etuede'], ['lauf', 'solo']]);
});
test('Übesession: Zeit aufteilen und Ablauf mit Uhrzeiten', () => {
  const even = { grund: 1, technik: 1, solo: 1, etuede: 1 }; assert.deepEqual(spread(60, even), { grund: 15, technik: 15, solo: 15, etuede: 15 });
  for (const n of [5, 32, 45, 50, 90, 97]) assert.equal(Object.values(spread(n, even)).reduce((a, b) => a + b, 0), n);
  assert.deepEqual(spread(120, { grund: 10, technik: 0, solo: 30, etuede: 20 }), { grund: 20, technik: 0, solo: 60, etuede: 40 });
  const t = timeline({ start: '23:30', min: 60, share: { grund: 15, technik: 0, solo: 25, etuede: 20 } }, [{ cat: 'solo', text: 'A', min: 10 }, { cat: 'solo', text: 'B', min: 20 }, { cat: 'technik', text: 'C', min: 5 }], CATS);
  assert.deepEqual(t.map((x) => [x.from, x.to, x.rest]), [['23:30', '23:45', 15], ['23:45', '23:45', -5], ['23:45', '00:10', -5], ['00:10', '00:30', 20]]); assert.deepEqual(t[2].items.map((x) => x.from), ['23:45', '23:55']);
});
test('Mehrere Übesessions je Tag; ältere Pläne bleiben lesbar', () => {
  assert.deepEqual(sessionsOf(undefined), []); assert.deepEqual(sessionsOf({ start: '17:00', min: 60, share: {} }).map((s) => s.id), ['s1']);
  const l = sessionsOf([{ id: 'b', start: '19:00' }, { id: 's1', start: '08:00' }]); assert.deepEqual(l.map((s) => s.id), ['s1', 'b']);
  const items = [{ text: 'alt' }, { text: 'abends', ses: 'b' }, { text: 'verwaist', ses: 'weg' }]; assert.deepEqual(itemsIn(l, l[0], items).map((x) => x.text), ['alt', 'verwaist']); assert.deepEqual(itemsIn(l, l[1], items).map((x) => x.text), ['abends']);
});
