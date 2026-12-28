import test from 'node:test'; import assert from 'node:assert/strict';
import { focusFor, program, share, NEW } from '../../app/js/core/einspielen.js'; import { build, rangeOf, wideRange, KINDS } from '../../app/js/core/uebungen.js'; import { PROFILES } from '../../app/js/practice/profiles.js';
const P = (id) => ({ id, ...PROFILES[id] });
test('jedes Programm: Minuten stimmen, Übungen lassen sich bauen, nichts doppelt', () => {
  for (const id of Object.keys(PROFILES)) for (const [f] of focusFor(P(id))) for (const t of [5, 10, 15, 20]) { const l = program(P(id), f, t); const w = `${id} ${f} ${t}`; assert.ok(l.length >= 2, w); assert.equal(l.reduce((a, x) => a + x.min, 0), t, w); assert.ok(l.every((x) => x.min >= 1 && KINDS[x.kind]), w); assert.equal(new Set(l.map((x) => JSON.stringify([x.kind, x.o]))).size, l.length, w); for (const x of l) assert.ok(build(x.kind, x.o, P(id), (NEW.includes(x.kind) ? wideRange : rangeOf)(P(id))).measures.length >= 1, w); }
});
test('Schwerpunkte je Instrument', () => {
  const k = (id) => focusFor(P(id)).map(([x]) => x).join(); assert.equal(k('schlagzeug'), 'alles'); assert.ok(!k('klavier').includes('klang') && !k('klavier').includes('bindung')); assert.ok(k('horn').includes('bindung')); assert.ok(program(P('horn'), 'alles', 10).some((x) => x.kind === 'natur')); assert.ok(program(P('oboe'), 'alles', 10).some((x) => x.kind === 'register'));
  assert.deepEqual(share([3, 2, 2, 2, 1], 10).reduce((a, b) => a + b), 10); assert.deepEqual(share([1, 1, 1], 5), [2, 2, 1]);
});
