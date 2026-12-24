import { contexts, stepIndex, fromStepIndex, writtenMidi } from './model.js';

const DIA = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
/** Halbtonabstand → [Stufen, Halbtöne]; wählt die Schreibweise, bei der die Tonarten höchstens 7 Vorzeichen haben. */
export function interval(semis, keys = [0]) {
  const s = Math.sign(semis) || 1; const n = Math.abs(semis);
  const steps = s * (Math.floor(n / 12) * 7 + DIA[n % 12]);
  const cost = (st) => Math.max(...keys.map((k) => Math.abs(k + semis * 7 - st * 12)));
  return [steps - 1, steps, steps + 1].map((st) => ({ st, c: cost(st) })).sort((a, b) => a.c - b.c || Math.abs(a.st - steps) - Math.abs(b.st - steps))[0].st;
}
export function transposePitch(p, steps, semis) {
  const q = fromStepIndex(stepIndex(p) + steps);
  q.a = writtenMidi(p) + semis - writtenMidi(q);
  while (q.a > 2 || q.a < -2) { // Doppelvorzeichen vermeiden
    const r = fromStepIndex(stepIndex(q) + Math.sign(q.a)); r.a = writtenMidi(q) - writtenMidi(r);
    q.s = r.s; q.o = r.o; q.a = r.a;
  }
  return q;
}
/** Transponiert die notierten Töne einer Stimme (optional nur Takte from..to). */
export function transposePart(score, part, semis, { from = 0, to = score.measures.length - 1, keys = true } = {}) {
  if (!semis) return;
  const ctx = contexts(score, part);
  const used = [...new Set(ctx.slice(from, to + 1).map((c) => c.key))];
  const oct = semis % 12 === 0;
  const steps = oct ? (semis / 12) * 7 : interval(semis, used);
  const shift = semis * 7 - steps * 12;
  for (let i = from; i <= to; i++) {
    const pm = part.m[i];
    for (const v of pm.v) for (const e of v.ev) e.p = e.p.map((p) => transposePitch(p, steps, semis));
    if (keys && !oct && (pm.key !== undefined || i === from)) pm.key = clampKey((pm.key ?? ctx[i].key) + shift);
  }
  if (keys && !oct && to + 1 < score.measures.length && part.m[to + 1].key === undefined) part.m[to + 1].key = ctx[to + 1].key;
}
const clampKey = (k) => (k > 7 ? k - 12 : k < -7 ? k + 12 : k);

/** Instrumentenwechsel. mode 'sound': Klang bleibt, Noten werden umgeschrieben. mode 'written': Notenbild bleibt. */
export function changeInstrument(score, part, newTr, mode) {
  if (mode === 'sound') transposePart(score, part, (part.tr || 0) - newTr);
  part.tr = newTr;
}
