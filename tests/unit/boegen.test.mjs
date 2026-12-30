import test from 'node:test'; import assert from 'node:assert/strict'; import { parse } from '../fixtures/pieces.mjs'; import { tidySlurs, openSlurs } from '../../app/js/core/model.js'; import { slurPairs } from '../../app/js/core/edit.js'; import { appendPage } from '../../app/js/core/merge.js'; import { upgradePiece } from '../../app/js/data.js';
const notes = (s) => s.parts[0].m.flatMap((m) => m.v[0].ev); const N = 'C4:4 D4:4 E4:4 F4:4';
const long = (n = 30) => { const s = parse(['(C4:4 D4:4) E4:4 F4:4', N, 'R', '(C4:4 D4:4) E4:4 F4:4', ...Array(n).fill(N)].join(' | ')); const a = s.parts[0].m[1].v[0].ev[0]; const b = s.parts[0].m[3 + n].v[0].ev[1]; a.sl = 1; b.se = 1; return { s, a, b }; };
test('falsch zugeordnetes Ende fällt weg, echte Bögen bleiben', () => {
  const { s, a, b } = long(); assert.equal(slurPairs(s.parts[0], 0).length, 3); assert.equal(tidySlurs(s), 1); assert.equal(b.se, undefined); assert.equal(a.sl, 1); assert.deepEqual([...openSlurs(s.parts[0], 0).keys()], [a]); assert.equal(slurPairs(s.parts[0], 0).filter((p) => p[1]).length, 2); assert.equal(tidySlurs(s), 0);
});
test('über einen Pausentakt ja, lange Phrase und eigene Form nein', () => {
  const s = parse(`(C4:4 D4:4 E4:4 F4:4 | R | ${N}) | (${N} | ${Array(9).fill(N).join(' | ')} | ${N})`); assert.equal(tidySlurs(s), 1); assert.equal(slurPairs(s.parts[0], 0).filter((p) => p[1]).length, 1);
  const { s: t, a, b } = long(); a.sp = { [b.id]: { u: 1 } }; assert.equal(tidySlurs(t), 0); assert.equal(b.se, 1);
});
test('gespeichertes Stück wird genau einmal berichtigt, nur nach Fotos', () => {
  const x = long(); const p = upgradePiece({ score: x.s, pages: [{}] }); assert.equal(x.b.se, undefined); x.b.se = 1; upgradePiece(p); assert.equal(x.b.se, 1); const y = long(); upgradePiece({ score: y.s }); assert.equal(y.b.se, 1);
  const c = parse(`(${N} | R`); const d = parse(`${N}`); d.parts[0].m[0].v[0].ev[2].se = 1; appendPage(c, d); assert.equal(notes(c).filter((e) => e.se).length, 0);
});
