// Gelesene Angaben richtigstellen: Taktart, Tonart, Schlüssel, jeweils ab einem Takt; dazu ein Vorschlag, wenn kurze Takte sich regelmäßig abwechseln
import { PPQ, clone, contexts, eventTicks, fromStepIndex, keyAlter, stepIndex, timeTicks } from './model.js';
const same = (a, b) => a.b === b.b && a.bt === b.bt && (a.sym || '') === (b.sym || ''); const near = (a, b) => Math.abs(a - b) <= 2;
/** Takt zu einer gedruckten Zahl; kommt sie doppelt vor, gilt die Stelle, an der sie wirklich gedruckt ist. -1: gibt es nicht */
export function barByNumber(score, n) { const l = score.measures.flatMap((m, i) => (m.n === n ? [i] : [])); return l.find((i) => !i || score.measures[i].no) ?? l[0] ?? -1; }
/** Alle Taktarten der Reihe nach: [{ mi, time }] */
export const timeList = (score) => contexts(score, score.parts[0]).flatMap((c, mi, l) => (!mi || !same(c.time, l[mi - 1].time) ? [{ mi, time: c.time }] : []));
export const keyList = (score) => contexts(score, score.parts[0]).flatMap((c, mi, l) => (!mi || c.key !== l[mi - 1].key ? [{ mi, key: c.key }] : []));
/** Taktart ab Takt mi bis zum nächsten Wechsel. null nimmt den Wechsel an dieser Stelle weg. Noten bleiben, wie sie sind. */
export function timeFrom(score, mi, time) {
  const M = score.measures; const C = contexts(score, score.parts[0]).map((c) => c.time); if (!time) { if (mi) delete M[mi].time; } else M[mi].time = clone(time); const now = contexts(score, score.parts[0]).map((c) => c.time);
  for (let i = 1; i < M.length; i++) if (M[i].time && same(now[i], now[i - 1])) delete M[i].time; M.forEach((m, i) => { if (!same(C[i], now[i])) { delete m.grp; delete m.gb; } }); delete score.gbRead; delete score.guessed;
}
/** Tonart ab Takt mi bis zum nächsten Wechsel. Das Notenbild bleibt: Töne ohne eigenes Zeichen folgen den neuen Vorzeichen. */
export function keyFrom(score, mi, key) {
  for (const p of score.parts) {
    const old = contexts(score, p).map((c) => c.key); if (p !== score.parts[0] && (score.parts[0].tr || 0) !== (p.tr || 0)) continue; if (key === null) { if (mi) delete p.m[mi].key; } else p.m[mi].key = key; const now = contexts(score, p).map((c) => c.key); for (let i = 1; i < p.m.length; i++) if (p.m[i].key !== undefined && now[i] === now[i - 1]) delete p.m[i].key;
    p.m.forEach((m, i) => { if (old[i] === now[i]) return; for (const st of new Set(m.v.map((v) => v.st))) { const own = new Set(); for (const v of m.v) if (v.st === st) for (const e of v.ev) if (e.k === 'n') for (const q of e.p) { const id = q.s + q.o; if (q.a !== keyAlter(old[i], q.s)) own.add(id); else if (!own.has(id)) q.a = keyAlter(now[i], q.s); } } });
  }
}
const MID = { G2: 34, F4: 22, C3: 28, C4: 26, P3: 34 };
/** Schlüssel am Anfang falsch gelesen: Das Notenbild bleibt, die Töne rücken bis zum nächsten Schlüsselwechsel. */
export function clefAt0(score, pi, clef) {
  const p = score.parts[pi]; const C = contexts(score, p); const was = C[0].clefs[0]; const d = (MID[clef.s + clef.l] ?? 34) - (MID[was.s + was.l] ?? 34); p.clefs[0] = { ...clef }; if (p.m[0].clef) delete p.m[0].clef[0]; if (!d) return;
  for (let i = 0; i < p.m.length; i++) { if (i && p.m[i].clef?.[0]) return; for (const v of p.m[i].v) if (v.st === 0) for (const e of v.ev) { if (e.clef) return; if (e.k === 'n') e.p = e.p.map((q) => { const plain = q.a === keyAlter(C[i].key, q.s); const n = fromStepIndex(stepIndex(q) + d); n.a = plain ? keyAlter(C[i].key, n.s) : q.a; return n; }); } }
}
const sign = (t) => { const q = t / PPQ; if (Math.abs(q - Math.round(q)) < 0.01) return { b: Math.round(q), bt: 4 }; const e = q * 2; return Math.abs(e - Math.round(e)) < 0.01 ? { b: Math.round(e), bt: 8 } : null; };
/**
 * Falsch gelesene Taktart erkennen, wenn gestrichelte Linien als Taktstriche gelten: Zwei Längen wechseln sich ab (4 und 3 Viertel), die Taktart passt nicht dazu.
 * Liefert { time, from, before, a, b, n } oder null. before: Taktart der Takte davor, wenn sie alle gleich lang sind und auch nicht passten.
 */
export function suggestTime(score) {
  const M = score.measures; const C = contexts(score, score.parts[0]).map((c) => c.time); const len = M.map((m, mi) => { let t = 0; for (const p of score.parts) for (const v of p.m[mi].v) t = Math.max(t, v.ev.reduce((x, e) => x + (e.full ? 0 : eventTicks(e, 0)), 0)); return Math.round(t) || null; }); const fits = (i) => near(len[i], timeTicks(C[i]));
  let best = null; for (const { mi: lo } of timeList(score)) {
    let hi = lo + 1; while (hi < M.length && !M[hi].time) hi++; const seen = new Set(); for (let i = lo; i < hi - 1; i++) {
      const [a, b] = [len[i], len[i + 1]]; if (!a || !b || near(a, b) || (fits(i) && fits(i + 1))) continue; const key = `${Math.round(a / 20)}|${Math.round(b / 20)}`; if (seen.has(key)) continue; seen.add(key); const time = sign(a + b); if (!time || time.b < 5 || time.b > 15 || near(a + b, timeTicks(C[i]))) continue;
      const P = []; for (let k = i; k < hi - 1; k++) if (len[k] && len[k + 1] && near(len[k], a) && near(len[k + 1], b) && !M[k].bar && !M[k].re && !M[k + 1].rs) P.push(k++); const heard = len.slice(i, hi).filter(Boolean).length; if (P.length < 3 || P.length * 2 < heard * 0.6) continue;
      if (!best || P.length > best.n) { const pre = len.slice(lo, P[0]).filter(Boolean); const L = pre[0]; const before = P[0] > lo && L && pre.every((x) => near(x, L)) && !near(L, timeTicks(C[lo])) ? sign(L) : null; best = { time, from: P[0], start: lo, before, a, b, n: P.length }; }
    }
  } return best;
}
export function takeSuggestion(score, x) { if (x.before) timeFrom(score, x.start, x.before); timeFrom(score, x.from, x.time); }
export const quarters = (t) => String(+(t / PPQ).toFixed(2)).replace('.', ',');
