// Stellen mitten im Takt: Übeabschnitte können auf jeder Note beginnen und enden.
// Ein Bereich ist { from, to, fromAt?, toAt? }: Taktindizes einschließlich, dazu Ticks ab Taktanfang.
// fromAt: Beginn der ersten Note; toAt: Beginn der letzten Note, sie klingt noch ganz. Fehlen beide, gelten ganze Takte.
import { PPQ, contexts, eventTicks, measureTicks } from './model.js';

const NEAR = 2; // gerundete Triolen
const near = (a, b) => Math.abs(a - b) <= NEAR;
const memo = (score, mi) => { const len = measureTicks(score)[mi]; const { time } = contexts(score, score.parts[0])[mi]; const beat = (PPQ * 4) / time.bt; const full = beat * time.b; return { len, time, beat, off: score.measures[mi].pickup && len < full ? full - len : 0 }; };
/** Alles, was in einem Takt beginnt, über alle Stimmen: [{ at, d, n (Note) }] */
function events(score, mi, len) { const out = []; for (const p of score.parts) for (const v of p.m[mi]?.v || []) { let at = 0; for (const e of v.ev) { const d = Math.round(eventTicks(e, len)); if (d) out.push({ at, d, n: e.k === 'n' }); at += d; } } return out; }
/** Mögliche Anfangs- und Endstellen eines Takts, aufsteigend */
export function onsets(score, mi) { const { len } = memo(score, mi); const out = []; for (const e of events(score, mi, len).sort((a, b) => a.at - b.at)) if (e.at < len - NEAR && !(out.length && near(out[out.length - 1], e.at))) out.push(e.at); return out.length ? out : [0]; }
/** Ende eines Bereichs in Ticks ab Taktanfang: Die Note an der Stelle klingt aus, höchstens bis zum Taktende */
export function endTick(score, mi, at) {
  const { len } = memo(score, mi); if (at === null || at === undefined || at >= len) return len; const E = events(score, mi, len); const here = E.filter((e) => near(e.at, at)); const pick = here.filter((e) => e.n);
  const end = here.length ? Math.max(...(pick.length ? pick : here).map((e) => e.at + e.d)) : Math.min(len, ...E.filter((e) => e.at > at).map((e) => e.at)); return end >= len - NEAR ? len : end;
}
/** Überflüssige Angaben weglassen: Anfang auf dem Taktanfang, Ende am Taktende */
export function tidySpan(score, r) { const out = { from: r.from, to: r.to }; if (r.fromAt > NEAR && r.fromAt < memo(score, r.from).len - NEAR) out.fromAt = Math.round(r.fromAt); if (r.toAt >= 0 && r.toAt !== null && endTick(score, r.to, r.toAt) < memo(score, r.to).len) out.toAt = Math.round(r.toAt); return out; }
export const partial = (r) => !!r.fromAt || (r.toAt ?? null) !== null;
export const sameSpan = (a, b) => a.from === b.from && a.to === b.to && (a.fromAt || 0) === (b.fromAt || 0) && (a.toAt ?? -1) === (b.toAt ?? -1);
/** Enthält der Bereich a den Bereich b ganz? */
export function covers(a, b) { const lo = (r) => r.from + (r.fromAt || 0) / 1e6; const hi = (r) => r.to + (r.toAt === null || r.toAt === undefined ? 0.999999 : r.toAt / 1e6); return lo(a) <= lo(b) && hi(a) >= hi(b); }

const PART = [[0, ''], [1 / 4, ' e'], [1 / 3, ' Triole 2'], [1 / 2, ' und'], [2 / 3, ' Triole 3'], [3 / 4, ' und e']];
/** Name einer Stelle: „2 und“ ist die zweite Hälfte der zweiten Zählzeit. Gezählt wird in Nennern der Taktart, im Auftakt vom Taktende her. */
export function beatName(score, mi, at) { const { beat, off } = memo(score, mi); const x = (at + off) / beat + 0.0005; const n = Math.floor(x); const f = x - n; const p = PART.reduce((a, b) => (Math.abs(b[0] - f) < Math.abs(a[0] - f) ? b : a)); return `${n + 1}${p[1]}${Math.abs(p[0] - f) > 0.02 ? (p[0] < f ? ' +' : ' −') : ''}`; }
/** Zählzeit → Ticks ab Taktanfang. frac: Anteil der Zählzeit (0 bis 1) */
export function beatTick(score, mi, n, frac = 0) {
  const { beat, off, len } = memo(score, mi); const at = Math.round((n - 1 + frac) * beat - off); const first = Math.floor(off / beat) + 1; const last = Math.ceil((off + len) / beat - 0.001);
  if (n < 1 || at < -NEAR || at >= len - NEAR) { const m = score.measures[mi]; throw new Error(`${m.n > 0 ? `Takt ${m.n}` : 'Der Auftakt'} hat ${first === last ? `nur Zählzeit ${last}` : `die Zählzeiten ${first} bis ${last}`}.`); } return Math.max(0, at);
}
/** Eine Note weiter (d = 1) oder zurück (d = -1); which: 'a' Anfang, 'z' Ende */
export function nudge(score, r, which, d) {
  const M = score.measures.length; let mi = which === 'a' ? r.from : r.to; let L = onsets(score, mi); let i;
  if (which === 'a') { i = L.findLastIndex((x) => x <= (r.fromAt || 0) + NEAR) + d; } else { const at = r.toAt ?? null; i = (at === null ? L.length - 1 : L.findLastIndex((x) => x <= at + NEAR)) + d; }
  if (i < 0) { if (!mi) return r; L = onsets(score, --mi); i = L.length - 1; } else if (i >= L.length) { if (mi >= M - 1) return r; mi++; L = onsets(score, mi); i = 0; }
  const q = which === 'a' ? { ...r, from: mi, fromAt: L[i] } : { ...r, to: mi, toAt: L[i] }; const a = q.fromAt || 0; const z = q.toAt ?? 1e9; if (q.from > q.to || (q.from === q.to && a > z + NEAR)) return r; return tidySpan(score, q);
}
