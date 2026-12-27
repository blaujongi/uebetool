import test from 'node:test'; import assert from 'node:assert/strict'; import { beatChoices, clicks, pulse } from '../../app/js/core/timeline.js'; import { PPQ as Q } from '../../app/js/core/model.js';
const T = (b, bt) => ({ b, bt }); const bar = (b, bt) => [{ start: 0, len: (Q * 4 * b) / bt, time: T(b, bt) }]; const L = (b, bt) => beatChoices(T(b, bt)).map((x) => `${x.name}/${x.n}`);
test('Schlag passend zur Taktart wählbar, ganzer Takt immer dabei', () => {
  assert.deepEqual(L(3, 4), ['Viertel/3', 'punktierte Halbe/1']); assert.deepEqual(L(4, 4), ['Viertel/4', 'Halbe/2', 'Ganze/1']); assert.deepEqual(L(2, 4), ['Viertel/2', 'Halbe/1']); assert.deepEqual(L(2, 2), ['Viertel/4', 'Halbe/2', 'Ganze/1']);
  assert.deepEqual(L(6, 8), ['Achtel/6', 'punktierte Viertel/2', 'punktierte Halbe/1']); assert.deepEqual(L(3, 8), ['Achtel/3', 'punktierte Viertel/1']); assert.deepEqual(L(6, 4), ['Viertel/6', 'Halbe/3', 'punktierte Halbe/2', 'punktierte Ganze/1']); assert.deepEqual(L(7, 8), ['Achtel/7', 'Achtel/0', 'Takte/1']); assert.deepEqual(L(5, 4), ['Viertel/5', 'Viertel/0', 'Takte/1']);
});
test('In 1: ein betonter Klick je Takt, auch nach einem Taktwechsel', () => {
  const b = [...bar(3, 4), { start: 3 * Q, len: 4 * Q, time: T(4, 4) }, { start: 7 * Q, len: 3 * Q, time: T(3, 4) }]; const c = clicks(b, 'bar'); assert.deepEqual(c.map((x) => x.on / Q), [0, 3, 7]); assert.ok(c.every((x) => x.strong)); assert.equal(pulse(T(3, 4), 'bar').q, 3);
});
test('6/8 in 6 mit Betonung auf 1 und 4, in 2 wie bisher; Voreinstellung unverändert', () => { assert.deepEqual(clicks(bar(6, 8), 'n').map((c) => c.level), [3, 1, 1, 2, 1, 1]); assert.deepEqual(clicks(bar(6, 8), 'd').map((c) => c.on / Q), [0, 1.5]); assert.deepEqual(clicks(bar(6, 8)).map((c) => c.on / Q), [0, 1.5]); assert.equal(clicks(bar(7, 8), 'bar').length, 1); });
