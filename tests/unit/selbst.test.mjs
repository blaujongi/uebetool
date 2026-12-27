import test from 'node:test'; import assert from 'node:assert/strict'; import { SelfRun } from '../../app/js/practice/selbst.js'; import { parseSteps, stepsOf, Progress } from '../../app/js/practice/modes.js';
const player = () => ({ o: { gap: 0 }, set: [], tempo: null, clock: { set(t, v) { player.last.set.push(v); } }, setTempo(v) { this.tempo = v; } });
/** Lässt n Durchläufe laufen und meldet das Tempo jedes Durchlaufs */
const run = (o, n, each = () => {}) => { const p = player(); player.last = p; const r = new SelfRun(o); const seen = []; for (let i = 0; i < n; i++) { assert.equal(r.segment({ type: 'pass', t: i }, p), true); seen.push(r.prog.bpm); each(i, r, p); } return { seen, r, p }; };
test('Eintippen: Tempofolge wird gelesen, Unsinn abgelehnt', () => {
  assert.deepEqual(parseSteps('50 70 55 75 60 80'), [50, 70, 55, 75, 60, 80]); assert.deepEqual(parseSteps('50, 70; 55…'), [50, 70, 55]); assert.match(parseSteps('50'), /mindestens zwei/); assert.match(parseSteps(''), /mindestens zwei/); assert.match(parseSteps('50 900', 20, 240), /^900 geht nicht/);
});
test('Eigene Folge geht vor, sonst wird gerechnet', () => { assert.deepEqual(stepsOf({ target: 72, start: 55, up: 15, down: 10 }), [55, 70, 60, 75, 65, 80, 70, 85, 75, 90]); assert.deepEqual(stepsOf({ eigen: [50, 70, 55], target: 72, start: 55, up: 15, down: 10 }), [50, 70, 55]);
  assert.deepEqual(stepsOf({ target: 60, start: 50, up: 20, down: 15 }).slice(0, 6), [50, 70, 55, 75, 60, 80]); });
test('Ohne Mikrofon: jeder Durchlauf zählt, das letzte Tempo wird gehalten', () => {
  const { seen, p } = run({ mode: 'festigen', eigen: [50, 70, 55], need: 2, q: 0.5 }, 9); assert.deepEqual(seen, [50, 50, 70, 70, 55, 55, 55, 55, 55]); assert.deepEqual(p.set, [35, 27.5]); assert.equal(p.o.gap, 0);
  assert.deepEqual(run({ mode: 'standard', start: 60, target: 72, step: 5, need: 1 }, 5).seen, [60, 65, 70, 72, 72]);
});
test('Ohne Mikrofon: Stufe vor und zurück, Tempo von Hand', () => {
  const { seen } = run({ mode: 'festigen', eigen: [50, 70, 55, 75], need: 3 }, 5, (i, r, p) => { if (i === 0) assert.equal(r.go(1, p), true); if (i === 1) r.go(-1, p); }); assert.deepEqual(seen, [50, 70, 50, 50, 50]);
  const x = run({ mode: 'standard', start: 60, target: 100, step: 5, need: 2, q: 1 }, 1); x.r.setTempo(80, x.p); assert.equal(x.p.tempo, 80); assert.equal(x.r.go(1, x.p), true);
});
test('Eigene Folge: andere Einstellungen lassen sie weiterlaufen, ein neues Ziel ersetzt sie', () => { const p = new Progress({ mode: 'festigen', eigen: [50, 70, 55], target: 70, start: 50, need: 1 }); p.pass('erfolg'); p.update({ need: 2, eigen: [50, 70, 55] }); assert.equal(p.bpm, 70); p.update({ target: 72, start: 55, eigen: undefined }); assert.deepEqual(p.seq.slice(0, 3), [55, 70, 60]); });
