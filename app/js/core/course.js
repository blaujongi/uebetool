// Tempoverlauf: Tempowechsel, rit. und accel., Fermaten und Verzierungen beim Abspielen.
// Die Noten behalten ihre notierten Ticks; der Verlauf bildet sie auf „gespielte“ Ticks bei gleichbleibendem Grundtempo ab.
import { PPQ, eventTicks, measureTicks, movements } from './model.js';

const SLOW = /\b(rit(?:\.|ard|en|\b)|rall(?:\.|ent|\b)|allarg|slentando|calando)/i; const FAST = /\b(accel|string(?:\.|endo))/i;
const BACK = /\b(a|in) tempo\b/i; const FIRST = /\btempo (i\b|1|primo)/i;
const TIMES = [[/doppio movimento/i, 2], [/meno mosso|pi[uù] lento|pi[uù] tranquillo/i, 0.85], [/pi[uù] mosso|pi[uù] allegro|pi[uù] vivo/i, 1.18]];
/** Tempowort aus einem Vortragstext: rit, acc, back, first, times */
export function tempoWord(text) {
  if (!text) return null; if (FIRST.test(text)) return { k: 'first' }; if (BACK.test(text)) return { k: 'back' };
  const t = TIMES.find(([r]) => r.test(text)); if (t) return { k: 'times', f: t[1] };
  return SLOW.test(text) ? { k: 'rit' } : FAST.test(text) ? { k: 'acc' } : null;
}
/** Angaben im Stück, die den Verlauf ändern, in der Reihenfolge der Noten: [{ g: Tick im Stück, mi, k, bpm|f }] */
function events(score, starts, lens) {
  const out = []; const add = (e) => { if (!out.some((x) => x.g === e.g && x.k === e.k)) out.push(e); };
  score.measures.forEach((m, mi) => {
    if (m.tempo?.bpm) add({ g: starts[mi] + Math.min(m.tempo.at || 0, lens[mi] - 1), mi, k: 'set', bpm: m.tempo.bpm });
    const word = (text, at) => { const w = tempoWord(text); if (w) add({ g: starts[mi] + at, mi, ...w }); }; word(m.text, 0); if (!m.tempo?.bpm) word(m.tempo?.text, 0);
    for (const p of score.parts) for (const v of p.m[mi]?.v || []) { let at = 0; for (const e of v.ev) { word(e.text, at); at += eventTicks(e, lens[mi]); } }
  });
  const rank = { rit: 1, acc: 1 }; return out.sort((a, b) => a.g - b.g || (rank[a.k] || 0) - (rank[b.k] || 0));
}
/** Notiertes Tempo als Abschnitte [{ a, b, f0, f1 }] in Vierteln pro Minute; ohne jede Angabe gilt 100 als Bezug */
function sections(score, starts, lens) {
  const E = events(score, starts, lens); const total = starts[starts.length - 1] + lens[lens.length - 1]; const first = E.find((e) => e.k === 'set')?.bpm || 100; let main = first; let cur = first; let at = 0; const out = []; const run = (to, f = cur) => { if (to > at) out.push({ a: at, b: to, f0: cur, f1: f }); at = Math.max(at, to); cur = f; };
  const ends = [...movements(score).slice(1).map((mi) => starts[mi]), total];
  E.forEach((e, i) => {
    run(e.g); if (e.k === 'set') { main = cur = e.bpm; return; } if (e.k === 'back') { cur = main; return; } if (e.k === 'first') { main = cur = first; return; } if (e.k === 'times') { main = cur = Math.max(20, Math.min(400, cur * e.f)); return; }
    // rit. und accel. reichen bis zur nächsten Angabe, sonst bis zum Satzende, sonst zwei Takte weit
    const bar = lens[e.mi]; const next = E.slice(i + 1).find((x) => x.g > e.g); const near = 4 * bar + 1; const close = next && next.g - e.g <= near ? next.g : ends.find((x) => x > e.g && x - e.g <= near) ?? e.g + 2 * bar;
    const goal = next?.g === close && next.k === 'set' ? next.bpm / cur : 0; const f = e.k === 'rit' ? (goal && goal < 0.95 ? Math.max(0.6, goal) : 0.7) : goal > 1.05 ? Math.min(1.6, goal) : 1.25;
    const keep = cur; run(Math.min(close, total), cur * f); if (next?.g !== close) cur = main; else if (next.k === 'rit' || next.k === 'acc') cur = next.k === e.k ? cur : keep;
  });
  run(total); return out;
}
const layout = (score) => { const lens = measureTicks(score); let g = 0; return { lens, starts: lens.map((l) => { const s = g; g += l; return s; }) }; };
/** Notiertes Tempo am Anfang eines Takts, null ohne Tempoangabe im Stück */
export function tempoAt(score, mi) { if (!score.measures.some((m) => m.tempo?.bpm)) return null; const { lens, starts } = layout(score); const s = sections(score, starts, lens).find((x) => x.b > starts[mi]); return s ? Math.round((s.f0 + ((s.f1 - s.f0) * (starts[mi] - s.a)) / (s.b - s.a)) * 100) / 100 : null; }
/** Fermaten eines Takts: [{ end, dur }] in Ticks ab Taktanfang, gemeinsam für alle Stimmen */
function fermatas(score, mi, len) { const m = new Map(); for (const p of score.parts) for (const v of p.m[mi]?.v || []) { let at = 0; for (const e of v.ev) { const d = eventTicks(e, len); at += d; if (e.ferm && d) m.set(Math.round(at), Math.max(m.get(Math.round(at)) || 0, d)); } } return [...m].map(([end, dur]) => ({ end, dur })).sort((a, b) => a.end - b.end); }
/** Was im Bereich vorkommt, für die Einstellungen */
export function courseParts(score, from, to) {
  const { lens, starts } = layout(score); const lo = starts[from]; const hi = starts[to] + lens[to]; const S = sections(score, starts, lens).filter((s) => s.b > lo && s.a < hi); let ferm = 0; let orn = false;
  for (let mi = from; mi <= to; mi++) { ferm += fermatas(score, mi, lens[mi]).length; orn ||= score.parts.some((p) => p.m[mi].v.some((v) => v.ev.some((e) => e.orn))); }
  return { tempo: S.some((s) => Math.abs(s.f0 - S[0].f0) > 0.01 || Math.abs(s.f1 - S[0].f0) > 0.01), ferm: ferm > 0, orn };
}
/**
 * Verlauf für eine Zeitachse. o: { tempo, ferm } – ferm ist die Länge einer Fermate als Vielfaches des Notenwerts, 0 oder 1 = nicht halten.
 * Liefert { len, at(tick), inv(gespielter Tick), k(tick) } oder null, wenn nichts zu tun ist. k: Tempo im Verhältnis zum Anfang.
 */
export function course(score, bars, o = {}) {
  if (!bars.length) return null; const { lens, starts } = layout(score); const S = sections(score, starts, lens); const X = [0]; const V = [0]; const K = []; let ref = null; let flat = true; let v = 0;
  const push = (x, dv, k) => { const p = X[X.length - 1]; if (x <= p) return; v += dv; X.push(x); V.push(v); K.push(k); if (Math.abs(k - 1) > 1e-6) flat = false; };
  for (const bar of bars) {
    const off = bar.off || 0; const g = starts[bar.mi] + off; const cuts = new Set([0, bar.len]); const holds = o.ferm > 1 ? fermatas(score, bar.mi, lens[bar.mi]).map((f) => ({ ...f, end: f.end - off })).filter((f) => f.end > 0 && f.end <= bar.len) : [];
    if (o.tempo !== false) for (const s of S) if (s.b > g && s.a < g + bar.len) { cuts.add(Math.max(0, s.a - g)); if (s.f0 !== s.f1) for (let x = Math.max(0, s.a - g); x < Math.min(bar.len, s.b - g); x += PPQ / 4) cuts.add(x); }
    for (const f of holds) { cuts.add(f.end); cuts.add(f.end - 1); } const C = [...cuts].sort((a, b) => a - b);
    for (let i = 1; i < C.length; i++) {
      const mid = g + (C[i - 1] + C[i]) / 2; const s = o.tempo === false ? null : S.find((q) => q.b > mid && q.a <= mid); const f = s ? s.f0 + ((s.f1 - s.f0) * (mid - s.a)) / (s.b - s.a) : 1; ref ??= s ? s.f0 + ((s.f1 - s.f0) * (g + C[i - 1] - s.a)) / (s.b - s.a) : 1; const k = f / ref; const h = holds.find((q) => q.end === C[i]);
      push(bar.start + C[i], (C[i] - C[i - 1]) / k + (h ? Math.max(PPQ / 2, Math.min(4 * PPQ, h.dur * (o.ferm - 1))) / k : 0), k); if (h) flat = false;
    }
  }
  if (flat) return null; const n = X.length - 1;
  const find = (A, q) => { let lo = 0; let hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m] <= q) lo = m; else hi = m; } return lo; };
  const conv = (A, B) => (q) => { if (q <= 0) return q; if (q >= A[n]) return B[n] + q - A[n]; const i = find(A, q); return B[i] + ((q - A[i]) * (B[i + 1] - B[i])) / (A[i + 1] - A[i]); };
  return { len: v, at: conv(X, V), inv: conv(V, X), k: (q) => K[find(X, Math.max(0, Math.min(X[n] - 1, q)))] };
}
/** Verzierung als einzelne Töne: [[Ton, Beginn in s, Länge in s]]. orn: { k, up, lo } klingend, start 'haupt' | 'oben' */
export function ornament(orn, midi, dur, start = 'haupt') {
  const s = Math.min(0.085, dur / 5); const short = (L) => L.map((m, i) => [m, i * s, i === L.length - 1 ? dur - i * s : s]);
  if (orn.k === 'mordent') return short([midi, orn.lo, midi]); if (orn.k === 'prall') return short(start === 'oben' ? [orn.up, midi, orn.up, midi] : [midi, orn.up, midi]); if (orn.k === 'turn') return short([orn.up, midi, orn.lo, midi]);
  let n = Math.max(3, Math.min(400, Math.round(dur / 0.085))); if ((n % 2 === 1) !== (start !== 'oben')) n++; const d = dur / n; return Array.from({ length: n }, (_, i) => [(i % 2 === 0) === (start !== 'oben') ? midi : orn.up, i * d, d]);
}
