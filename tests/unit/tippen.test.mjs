import test from 'node:test'; import assert from 'node:assert/strict'; import { addTap, tapBpm } from '../../app/js/core/tippen.js';
const run = (ts) => ts.reduce(addTap, []); const beat = (bpm, n, t0 = 0, j = 0) => Array.from({ length: n }, (_, i) => t0 + (i * 60000) / bpm + (i % 2 ? j : -j));
test('gleichmäßig, langsam, schnell', () => { for (const b of [20, 42, 60, 80, 132, 208, 300]) assert.equal(tapBpm(run(beat(b, 6))), b); assert.equal(tapBpm([5]), null); });
test('ungenau getippt bleibt nah dran', () => { assert.ok(Math.abs(tapBpm(run(beat(80, 10, 0, 25))) - 80) <= 1); });
test('Pause beginnt von vorn, neues Tempo gilt schnell', () => { const a = beat(100, 6); assert.equal(run([...a, 9000]).length, 1); const c = [...a, ...beat(60, 4, a[5] + 1000)]; assert.equal(tapBpm(run(c)), 60); assert.equal(tapBpm(run([...beat(60, 6), ...beat(120, 4, 5500)])), 120); });
test('Prellen zählt nicht', () => { assert.equal(tapBpm(run([0, 40, 750, 790, 1500, 2250])), 80); });
