import test from 'node:test'; import assert from 'node:assert/strict';
import { settle, fresh, sizeOf, streak, rankOf, pick, progress, SIZES } from '../../app/js/core/reward.js'; import { SAYINGS, JOKES, jokePool } from '../../app/js/core/humor.js';
const T = '2026-12-26'; const at = new Date(2026, 11, 26, 18).getTime(); const start = () => ({ ...fresh(), since: '2026-12-20' });
const it = (id, done, min = 10) => ({ id, cat: 'grund', text: id, min, ...(done ? { done: { at, secs: min * 60 } } : {}) });
test('Punkte zählen einmal, werden nie abgezogen, Übesession zählt erst vollständig', () => {
  const data = { days: { [T]: [it('a', true), it('b', false)] }, frames: { [T]: [{ id: 's1', start: '17:00', min: 20, share: {} }] }, sessions: [] };
  let r = settle(start(), data, T); assert.equal(r.plus, 15); assert.equal(r.events.length, 0); assert.equal(settle(r.state, data, T).plus, 0);
  data.days[T][1] = it('b', true); r = settle(r.state, data, T); assert.equal(r.plus, 35); assert.deepEqual(r.events.map((e) => e.kind), ['session']);
  data.days[T][1] = it('b', false); r = settle(r.state, data, T); assert.equal(r.state.pts, 50); data.days[T][1] = it('b', true); assert.equal(settle(r.state, data, T).plus, 0);
});
test('Stufen, Übetage in Folge und ausgeschaltet', () => {
  const s = (d, moved) => ({ id: 'x' + d, piece: 'p', title: 'P', at: new Date(2026, 11, d, 18).getTime(), secs: 60, passes: [{ moved }, { moved }] });
  const data = { days: {}, frames: {}, sessions: [s(24), s(25), s(26, true)] }; const r = settle(start(), data, T); assert.equal(r.plus, 3 + 20 + 15); assert.deepEqual(r.events.map((e) => [e.kind, e.n]), [['stufe', 2], ['folge', 3]]);
  assert.equal(settle({ ...start(), on: false }, data, T).plus, 0); assert.equal(streak(['2026-12-24', '2026-12-25'], T), 2); assert.equal(streak(['2026-12-24'], T), 0);
});
test('Eigene Ziele: Anreiz wächst mit dem Ziel', () => {
  assert.deepEqual([60, 300, 900].map((soll) => sizeOf({ kind: 'min', soll })), ['klein', 'mittel', 'gross']); assert.ok(SIZES.klein.pts < SIZES.mittel.pts && SIZES.mittel.pts < SIZES.gross.pts);
  const st = start(); st.goals = [{ id: 'g', kind: 'ueb', soll: 1, text: '1 Übung', from: T, lohn: 'Kuchen' }, { id: 'h', kind: 'frei', soll: 1, size: 'gross', text: 'auswendig', from: T, reach: true }];
  const r = settle(st, { days: { [T]: [it('a', true)] }, frames: {}, sessions: [] }, T); assert.deepEqual(r.events.map((e) => [e.size, e.pts]), [['klein', 25], ['gross', 300]]); assert.equal(r.state.pts, 10 + 5 + 325); assert.equal(settle(r.state, { days: {}, frames: {}, sessions: [] }, T).events.length, 0);
});
test('Ziele je Instrument, doppelte Minuten, Größe nach Tagespensum', () => {
  const x = (id, inst, min) => ({ ...it(id, true, min), inst }); const data = { days: { [T]: [x('a', 'klavier', 10), x('b', 'oboe', 30), { ...x('c', 'klavier', 5), piece: 'p' }] }, frames: {}, sessions: [{ id: 's', piece: 'p', inst: 'klavier', title: 'P', at, secs: 600 }, { id: 'q', piece: 'q', inst: 'klavier', title: 'Q', at, secs: 120 }] };
  const g = (kind, inst) => ({ kind, soll: 99, from: T, inst }); assert.equal(progress(g('min', 'klavier'), data), 17); assert.equal(progress(g('min', 'oboe'), data), 30); assert.equal(progress(g('min'), data), 47); assert.equal(progress({ ...g('min'), base: 40 }, data), 7); assert.equal(progress(g('ueb', 'klavier'), data), 2); assert.equal(progress(g('tage', 'horn'), data), 0);
  const a = settle(start(), data, T); const st = { ...start(), boost: { inst: 'klavier', from: T } }; const b = settle(st, data, T); assert.equal(b.plus - a.plus, 17); assert.equal(settle(b.state, data, T).plus, 0);
  assert.equal(sizeOf({ kind: 'min', soll: 300, pensum: 90 }), 'klein'); assert.equal(sizeOf({ kind: 'min', soll: 300, pensum: 15 }), 'mittel'); assert.equal(sizeOf({ kind: 'min', soll: 400, pensum: 15 }), 'gross');
});
test('Ränge, Abwechslung und Texte', () => {
  assert.equal(rankOf(0).name, 'Einspielen'); assert.equal(rankOf(99999).next, null); const seen = []; const got = Array.from({ length: 5 }, () => pick([1, 2, 3, 4, 5], seen)); assert.equal(new Set(got).size, 5); assert.notEqual(pick([1, 2, 3, 4, 5], seen), got[4]);
  assert.equal(new Set(JOKES.map((j) => j.id)).size, JOKES.length); assert.ok(jokePool(['tuba']).includes('tu1') && jokePool(['tuba']).includes('a1') && !jokePool(['tuba']).includes('ob1') && jokePool().length === JOKES.length); for (const t of [...SAYINGS, ...JOKES.map((j) => j.t)]) assert.ok(t.length < 190 && !/[–—]/.test(t));
});
