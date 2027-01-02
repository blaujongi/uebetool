// Ordnet Takte einer Aufnahme zu: Klangfarbenprofile (Chroma) von Noten und Aufnahme werden mit dynamischer Zeitanpassung verglichen.
// Funktioniert auch bei mehrstimmigen Aufnahmen, weil nur die Verteilung der zwölf Tonklassen zählt.
import { getFFT } from './pitch.js';
export const RATE = 11025; const N = 4096; const HOP = 1024; export const STEP = HOP / RATE;
const FLOOR = 1 / Math.sqrt(12); // Stille: alle Tonklassen gleich
/** Chroma je Rahmen (Float32Array, 12 Werte je Rahmen) */
export function chroma(x, sr = RATE) {
  const fft = getFFT(N); const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); const M = Math.max(0, Math.floor((x.length - N) / HOP) + 1); const re = new Float32Array(N); const im = new Float32Array(N); const mags = []; const lo = Math.ceil((55 * N) / sr); const hi = Math.floor((2100 * N) / sr);
  // Stimmung der Aufnahme schätzen: mittlere Abweichung starker Spektralspitzen vom Halbtonraster
  let cs = 0; let sn = 0; const spec = [];
  for (let m = 0; m < M; m++) { for (let i = 0; i < N; i++) { re[i] = x[m * HOP + i] * win[i]; im[i] = 0; } fft.run(re, im); const g = new Float32Array(hi + 2); for (let k = lo - 1; k <= hi + 1; k++) g[k] = Math.hypot(re[k], im[k]); let mx = 0; for (let k = lo; k <= hi; k++) mx = Math.max(mx, g[k]); const pk = []; for (let k = lo; k <= hi; k++) if (g[k] > g[k - 1] && g[k] >= g[k + 1] && g[k] > mx * 0.02) { const d = (0.5 * (g[k - 1] - g[k + 1])) / (g[k - 1] - 2 * g[k] + g[k + 1] || 1); const f = ((k + d) * sr) / N; const p = 69 + 12 * Math.log2(f / 440); pk.push([p, g[k]]); if (f > 200) { const a = 2 * Math.PI * (p - Math.round(p)); cs += g[k] * Math.cos(a); sn += g[k] * Math.sin(a); } } spec.push(pk); mags.push(mx); }
  const tune = Math.atan2(sn, cs) / (2 * Math.PI); const loud = Math.max(1e-6, ...mags); const C = new Float32Array(M * 12);
  spec.forEach((pk, m) => { let s = 0; for (const [p, a] of pk) { const q = p - tune; const r = Math.round(q); if (Math.abs(q - r) > 0.4) continue; C[m * 12 + (((r % 12) + 12) % 12)] += Math.sqrt(a) * (p < 84 ? 1 : 0.5); } for (let k = 0; k < 12; k++) s += C[m * 12 + k] ** 2; s = Math.sqrt(s); const quiet = mags[m] < loud * 0.012; for (let k = 0; k < 12; k++) C[m * 12 + k] = quiet || !s ? FLOOR : C[m * 12 + k] / s; });
  return { C, M, tune };
}
/** Erwartetes Chroma aus Zeitleisten (Ticks) aller Stimmen bei angenommenem Tempo. tls: [{notes,len}] */
export function scoreChroma(tls, ticksPerFrame) {
  const len = Math.max(...tls.map((t) => t.len)); const M = Math.ceil(len / ticksPerFrame); const C = new Float32Array(M * 12); const H = [[0, 1], [12, 0.5], [19, 0.33], [24, 0.25], [28, 0.12]];
  for (const tl of tls) for (const n of tl.notes) n.midis.forEach((m, k) => { const a = Math.floor(n.on / ticksPerFrame); const b = Math.max(a + 1, Math.round((n.on + n.durs[k]) / ticksPerFrame)); for (let f = a; f < b && f < M; f++) for (const [d, w] of H) C[f * 12 + ((((Math.round(m) + d) % 12) + 12) % 12)] += w; });
  for (let f = 0; f < M; f++) { let s = 0; for (let k = 0; k < 12; k++) s += C[f * 12 + k] ** 2; s = Math.sqrt(s); for (let k = 0; k < 12; k++) C[f * 12 + k] = s ? C[f * 12 + k] / s : FLOOR; } return { C, M };
}
/** Teilfolgen-Zeitanpassung: die ganze Notenfolge wird in der Aufnahme gesucht (Vor- und Nachspiel erlaubt). */
export function subseqDTW(S, A, rot = 0) {
  const n = S.M; const m = A.M; const D = new Float32Array(n * m); const B = new Uint8Array(n * m); const cost = (i, j) => { let s = 0; for (let k = 0; k < 12; k++) s += S.C[i * 12 + k] * A.C[j * 12 + ((k + rot) % 12)]; return 1 - s; };
  for (let j = 0; j < m; j++) D[j] = cost(0, j);
  for (let i = 1; i < n; i++) for (let j = 0; j < m; j++) { const c = cost(i, j); const o = i * m + j; let b = D[o - m] + c * 1.0 + 0.04; let t = 1; if (j > 0 && D[o - m - 1] + c < b) { b = D[o - m - 1] + c; t = 2; } if (j > 1 && i > 0) { const v = D[o - m - 2] + c * 1.0 + 0.03; if (v < b) { b = v; t = 3; } } if (j > 0) { const v = D[o - 1] + c * 0.5 + 0.12; if (v < b) { b = v; t = 4; } } D[o] = b; B[o] = t; }
  let e = 0; for (let j = 0; j < m; j++) if (D[(n - 1) * m + j] < D[(n - 1) * m + e]) e = j; const map = new Float32Array(n).fill(-1); let i = n - 1; let j = e; map[i] = j; while (i > 0) { const t = B[i * m + j]; if (t === 1) i--; else if (t === 2) { i--; j--; } else if (t === 3) { i--; j -= 2; } else j--; map[i] = j; } return { cost: D[(n - 1) * m + e] / n, map };
}
/**
 * @param {Float32Array} x Mono bei RATE @param tls Zeitleisten aller Stimmen, bars der ersten gilt
 * @returns {{bars:[{mi,t}], end, conf:'sicher'|'unsicher', why, cost, margin}}
 */
export function alignRecording(x, tls, bpmHint, onProgress = () => {}) {
  const A = chroma(x); onProgress(0.4); if (A.M < 10) throw new Error('Die Aufnahme ist zu kurz.'); const len = Math.max(...tls.map((t) => t.len)); const secs = x.length / RATE; const PPQ = 10080; let best = null; const guess = [bpmHint, (len / PPQ / secs) * 60].filter((b) => b > 15 && b < 400); const tried = new Set();
  for (const b0 of guess) for (const k of [0.8, 1, 1.25]) { const bpm = Math.round(b0 * k); if ([...tried].some((t) => Math.abs(t - bpm) / t < 0.08)) continue; tried.add(bpm); const tpf = (bpm / 60) * PPQ * STEP; const S = scoreChroma(tls, tpf); if (S.M < 4 || S.M * A.M > 6e7) continue; const r = subseqDTW(S, A); const span = (r.map[S.M - 1] - r.map[0]) / S.M; const c = r.cost + Math.abs(Math.log2(Math.max(0.1, span))) * 0.03; if (!best || c < best.c) best = { ...r, c, tpf, S, bpm }; onProgress(0.4 + 0.04 * tried.size); }
  if (!best) throw new Error('Für diese Aufnahme ist keine automatische Zuordnung möglich.'); const rot = []; for (let r = 1; r < 12; r++) { rot.push(subseqDTW(best.S, A, r).cost); onProgress(0.65 + 0.03 * r); } const other = Math.min(...rot); const margin = other - best.cost;
  const at = (tick) => { const f = tick / best.tpf; const i = Math.min(best.S.M - 1, Math.floor(f)); const j = Math.min(best.S.M - 1, i + 1); return Math.max(0, (best.map[i] + (best.map[j] - best.map[i]) * (f - i)) * STEP + (N / 2 / RATE) * 0.5); }; const bars = tls[0].bars.map((b) => ({ mi: b.mi, t: at(b.start) }));
  const lens = bars.slice(1).map((b, i) => (b.t - bars[i].t) / (tls[0].bars[i].len || 1)).sort((a, b) => a - b); const med = lens[lens.length >> 1] || 1; const odd = lens.filter((v) => v < med * 0.45 || v > med * 2.2).length / Math.max(1, lens.length);
  let why = ''; if (margin < 0) why = 'Die Aufnahme klingt eher in einer anderen Tonart.'; else if (best.cost > 0.42 || margin < 0.05) why = 'Noten und Aufnahme passen nur teilweise zusammen.'; else if (odd > 0.15) why = 'Einige Takte sind auffällig kurz oder lang.'; return { bars, end: at(len - 1), conf: why ? 'unsicher' : 'sicher', why, cost: best.cost, margin, tune: A.tune };
}
