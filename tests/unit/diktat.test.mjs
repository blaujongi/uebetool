import test from 'node:test'; import assert from 'node:assert/strict';
import { flip, setTempo, spokenSection, spokenTempo, tempoOf } from '../../app/js/core/diktat.js'; import { checks, ignore } from '../../app/js/core/pruefen.js'; import { parse } from '../fixtures/pieces.mjs'; import { newScore, uid } from '../../app/js/core/model.js';
const S = (n, time) => { const s = newScore('x'); const p = s.parts[0]; const a = structuredClone(s.measures[0]); while (s.measures.length < n) { s.measures.push({ ...structuredClone(a), id: uid('m'), n: s.measures.length + 1 }); p.m.push(structuredClone(p.m[0])); } return s; };
test('Tempo aus gesprochenem Text', () => {
  for (const [t, v, q] of [['Viertel gleich 80', 80, 1], ['Viertel = 120', 120, 1], ['punktierte Viertel gleich 60', 60, 1.5], ['Halbe ist gleich sechzig', 60, 2], ['mit Tempo 72', 72, null], ['Viertel in 120', 120, 1]]) assert.deepEqual(spokenTempo('Takt 1 bis 2, ' + t), { tempo: { v, q }, rest: 'Takt 1 bis 2' }, t);
  assert.equal(spokenTempo('Takt 3, Viertel 2 bis Takt 4').tempo, null); assert.equal(spokenTempo('Rhythmus in Achteln').tempo, null);
});
test('Abschnitt, Schwerpunkt und Tempo zusammen', () => {
  const s = S(20); const f = (t) => { const x = spokenSection(t, s); return [x.range && x.range.from + 1, x.range && x.range.to + 1, x.hinweis, x.tempo?.v]; };
  assert.deepEqual(f('Takt 7 bis 8'), [7, 8, '', undefined]); assert.deepEqual(f('Takt 7 bis 8 Rhythmus Viertel gleich 80'), [7, 8, 'Rhythmus', 80]); assert.deepEqual(f('Takt sieben bis acht, Schwerpunkt Läufe und Dynamik, Tempo 80'), [7, 8, 'Läufe und Dynamik', 80]);
  const x = spokenSection('von Takt 4 Zählzeit 2 und bis Takt 6 Zählzeit 3', parse(Array(8).fill('C4:4 D4:8 E4:8 F4:4 G4:4').join(' | '))); assert.ok(x.range.from === 3 && x.range.to === 5 && x.range.fromAt > 0 && x.range.toAt > 0, JSON.stringify(x)); assert.equal(spokenSection('Rhythmus', s).range, null);
});
test('Tempo setzen ändert nur das Tempo', () => {
  const p = { score: S(4), practice: null }; const s = { id: 'a', from: 0, to: 1 }; setTempo(p, s, { v: 120, q: 1 }); assert.deepEqual(tempoOf(s), { v: 120, q: 1, ziel: null }); assert.equal(s.set.bpm, 120);
  setTempo(p, s, { v: 60, q: 2, ziel: 80 }); assert.equal(s.set.bpm, 120); assert.deepEqual(tempoOf(s), { v: 60, q: 2, ziel: 80 }); s.set.vol = 3; setTempo(p, s, { v: 50, q: 2, ziel: null }); assert.equal(s.set.vol, 3); assert.equal(tempoOf(s).ziel, null);
});
test('Schwerpunkt an- und abwählen', () => { assert.equal(flip('Läufe sauber', 'Rhythmus'), 'Läufe sauber, Rhythmus'); assert.equal(flip('Läufe sauber, rhythmus', 'Rhythmus'), 'Läufe sauber'); });
test('Prüfhinweise: außerhalb der Abschnitte ruhend, Ignoriertes kehrt mit einem Abschnitt zurück', () => {
  const p = { score: S(6), sections: [] }; for (const i of [1, 4]) p.score.parts[0].m[i].v[0].ev[0].uns = { why: 'unsicher' }; const n = () => { const k = checks(p); return [k.offen.length, k.aussen.length, k.ignoriert.length]; };
  assert.deepEqual(n(), [2, 0, 0]); p.sections.push({ id: 'a', from: 0, to: 2 }); assert.deepEqual(n(), [1, 1, 0]); ignore(p, [...checks(p).offen, ...checks(p).aussen]); assert.deepEqual(n(), [0, 0, 2]); p.sections.push({ id: 'b', from: 3, to: 5 }); assert.deepEqual(n(), [1, 0, 1]); p.alles = true; assert.deepEqual(n(), [1, 0, 1]);
});
