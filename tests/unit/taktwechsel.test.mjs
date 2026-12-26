import test from 'node:test'; import assert from 'node:assert/strict'; import { guessCompound, takeTimes } from '../../app/js/core/merge.js'; import { checkMeasures, renumber, contexts } from '../../app/js/core/model.js'; import { parse } from '../fixtures/pieces.mjs';
const T = (b, bt) => ({ b, bt }); const sig = (s) => contexts(s, s.parts[0]).map((c) => `${c.time.b}/${c.time.bt}`).join(' ');
const mk = (txt, times) => { const s = parse(txt); s.measures.forEach((m) => delete m.time); for (const [i, b, bt] of times) s.measures[i].time = T(b, bt); renumber(s); return s; };
test('Ohne gedruckte Taktart: punktierte Viertel sprechen für 6/8', () => {
  const s = mk('C4:4. D4:4 E4:8 | C4:4. C4:4. | C4:4 D4:8 E4:4 F4:8', [[0, 3, 4]]); assert.equal(guessCompound(s), true); assert.equal(sig(s), '6/8 6/8 6/8'); const w = mk('C4:4 D4:4 E4:4 | C4:4. D4:8 E4:4 | C4:2 D4:4', [[0, 3, 4]]); assert.equal(guessCompound(w), false);
});
test('Neu gelesene Taktarten im gespeicherten Stück, eigene Änderungen bleiben', () => {
  const Q = (n) => Array(n).fill('C4:4').join(' '); const txt = [Q(4), Q(5), Q(6), Q(4), Q(4)].join(' | '); const alt = mk(txt, [[0, 4, 4]]); const neu = mk(txt, [[0, 4, 4], [1, 5, 4], [2, 6, 4], [3, 4, 4]]); assert.equal(checkMeasures(alt).length, 2); assert.equal(takeTimes(alt, neu), 2); assert.equal(sig(alt), '4/4 5/4 6/4 4/4 4/4'); assert.equal(checkMeasures(alt).length, 0); assert.equal(takeTimes(alt, neu), 0);
  // Von Hand auf 3/4 gestellter und passend gefüllter Takt bleibt, auch wenn die Lesung 4/4 sagt
  const hand = mk([Q(4), Q(3), Q(4)].join(' | '), [[0, 4, 4], [1, 3, 4], [2, 4, 4]]); assert.equal(takeTimes(hand, mk([Q(4), Q(4), Q(4)].join(' | '), [[0, 4, 4]])), 0); assert.equal(sig(hand), '4/4 3/4 4/4'); assert.equal(takeTimes(hand, mk(Q(4), [[0, 4, 4]])), 0);
});
