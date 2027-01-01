import test from 'node:test'; import assert from 'node:assert/strict'; import { places, readPairs, setPrinted } from '../../app/js/core/anker.js'; import { renumber } from '../../app/js/core/model.js';
// Seite mit „tacet“: 492 bis 513 stimmen, gedruckt folgt 544, darin zu kurz gelesene Pausen, dann 555
const S = () => { const s = { firstNumber: 492, measures: Array.from({ length: 60 }, (_, i) => ({ id: 'm' + i })) }; const M = s.measures; for (const i of [6, 9, 13, 18, 20, 22, 30, 36, 46]) M[i].sys = true; M[40].page = true; M[40].no = 587; M[36].no = 520; M[22].mark = '75'; M[30].mark = '77'; M[40].mark = '79'; renumber(s); return s; };
test('Gedruckte Zahlen gelten ab ihrer Stelle, davor bleibt alles gleich', () => {
  const s = S(); const r = readPairs(s, '75 = 544, Zeichen 77 ist 555'); assert.deepEqual(r, { list: [{ mi: 22, no: 544 }, { mi: 30, no: 555 }], wrong: [] }); setPrinted(s, r.list); const n = s.measures.map((m) => m.n); assert.deepEqual([n[0], n[21], n[22], n[29], n[30], n[36], n[39], n[40], n[59]], [492, 513, 544, 551, 555, 561, 564, 587, 606]);
  setPrinted(s, [{ mi: 40, no: 565 }]); assert.deepEqual([39, 40, 59].map((i) => s.measures[i].n), [564, 565, 584]);
  assert.equal(readPairs(s, '99 = 3').wrong.length, 1); assert.deepEqual(places(s).map((p) => [p.seite, p.von, p.bis, p.zeilen.length]), [[1, 0, 39, 9], [2, 40, 59, 2]]);
});
