// Lange Töne gerade aushalten: Der Einsatz bleibt die Aufnahme, danach folgt ein völlig gleichmäßiger Ton mit derselben Klangfarbe.
// Eine Schleife aus der Aufnahme selbst würde jede kleine Schwankung im Takt der Schleife wiederholen, also pulsieren.
const TAU = 2 * Math.PI;

const N = 32768;
let COS = null; let SIN = null;
/** Spektrum um die Mitte c (Halbbreite h, Hann-Fenster); Phasen beziehen sich auf die Mitte */
function spectrum(x, c, h) {
  if (!COS) { COS = new Float32Array(N / 2); SIN = new Float32Array(N / 2); for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos((TAU * i) / N); SIN[i] = Math.sin((TAU * i) / N); } }
  const re = new Float32Array(N); const im = new Float32Array(N); for (let i = -h; i <= h; i++) re[(i + N) % N] = ((x[c + i] || 0) * (1 + Math.cos((Math.PI * i) / h))) / h;
  for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) { const half = len >> 1; const step = N / len; for (let i = 0; i < N; i += len) for (let j = 0, k = 0; j < half; j++, k += step) { const p = i + j; const q = p + half; const a = re[q] * COS[k] + im[q] * SIN[k]; const b = im[q] * COS[k] - re[q] * SIN[k]; re[q] = re[p] - a; im[q] = im[p] - b; re[p] += a; im[p] += b; } }
  return { re, im, abs: (hz, sr) => { const k = Math.round((hz * N) / sr); return Math.hypot(re[k], im[k]); } };
}
/** Genaue Grundfrequenz: der Teilton-Kamm mit der größten Summe, höchstens 30 Cent daneben */
function tune(S, sr, f) {
  const K = Math.max(1, Math.min(8, Math.floor((sr * 0.4) / f))); let best = f; let top = -1;
  for (let d = -30; d <= 30; d += 2) { const g = f * 2 ** (d / 1200); let s = 0; for (let k = 1; k <= K; k++) s += S.abs(g * k, sr); if (s > top * 1.0001) { top = s; best = g; } } return best;
}

/**
 * x: Aufnahme, f: Soll-Grundfrequenz der Aufnahme, on: Einsatz in Sekunden
 * → { data, start, end } mit Schleifengrenzen in Sekunden oder null, wenn die Aufnahme zu kurz ist
 */
export function steady(x, sr, f, on = 0) {
  const h = Math.round(sr * Math.max(0.09, Math.min(0.14, 6 / f))); const c = Math.round((on + 0.34) * sr); const fade = Math.round(sr * 0.16); const last = x.length - h - 1; if (c + h + fade > x.length) return null;
  // Klangfarbe: Mittel über den gehaltenen Teil, Phase vom Übergang, damit sich beim Überblenden nichts auslöscht
  const K = Math.max(1, Math.floor(Math.min(sr * 0.45, 12000) / f)); const spots = [c]; for (let i = 1; i < 4; i++) { const s = Math.round(c + ((Math.min(last, x.length * 0.8) - c) * i) / 3); if (s > spots[spots.length - 1] + h / 2) spots.push(s); }
  const S = spots.map((s) => spectrum(x, s, h)); const fs = S.map((s) => tune(s, sr, f)); const re = []; const im = [];
  for (let k = 1; k <= K; k++) { const b = Math.round((fs[0] * k * N) / sr); const now = Math.hypot(S[0].re[b], S[0].im[b]) || 1e-9; let m = 0; S.forEach((s, i) => { m += s.abs(fs[i] * k, sr) ** 2; }); const g = Math.sqrt(m / S.length) / now; re.push(S[0].re[b] * g); im.push(S[0].im[b] * g); }
  // Schleife aus ganzen Schwingungen, deren Länge fast genau auf Abtastwerte fällt
  const per = sr / f; let n = 1; let err = 1; for (let i = Math.ceil((sr * 0.08) / per); i <= Math.ceil((sr * 0.16) / per); i++) { const e = Math.abs(i * per - Math.round(i * per)); if (e < err - 1e-6) { err = e; n = i; } }
  const L = Math.round(n * per); const loop = new Float32Array(L);
  for (let k = 1; k <= K; k++) { if (Math.hypot(re[k - 1], im[k - 1]) < 1e-6) continue; const w = (TAU * n * k) / L; const cw = Math.cos(w); const sw = Math.sin(w); let a = 1; let b = 0; for (let i = 0; i < L; i++) { loop[i] += re[k - 1] * a - im[k - 1] * b; const t = a * cw - b * sw; b = b * cw + a * sw; a = t; } }
  const from = c - (fade >> 1); const start = from + fade; const data = new Float32Array(start + L + 64);
  for (let i = 0; i < data.length; i++) { const s = loop[(((i - c) % L) + L) % L]; if (i < from) data[i] = x[i]; else if (i < start) { const w = 0.5 - 0.5 * Math.cos((Math.PI * (i - from)) / fade); data[i] = x[i] * (1 - w) + s * w; } else data[i] = s; }
  return { data, start: start / sr, end: (start + L) / sr };
}

/** Gesang: Stimme und Vibrato bleiben, nur das An- und Abschwellen in der Schleife [ls, le] (Sekunden) wird ausgeglichen */
export function level(x, sr, ls, le, on = 0) {
  const a = Math.round(ls * sr); const b = Math.round(le * sr); const hop = Math.round(sr * 0.01); const h = Math.round(sr * 0.032); const from = Math.max(h, Math.min(a, Math.round((on + 0.25) * sr))); const at = (i) => x[i < b ? i : a + ((i - b) % (b - a))] || 0;
  const N = Math.ceil((b - from) / hop) + 1; const env = new Float32Array(N); for (let k = 0; k < N; k++) { const c = from + k * hop; let s = 0; let g = 0; for (let i = -h; i <= h; i += 2) { const w = 0.5 + 0.5 * Math.cos((Math.PI * i) / h); s += w * at(c + i) ** 2; g += w; } env[k] = Math.sqrt(s / g); }
  const t = [...env].sort((p, q) => p - q)[N >> 1]; const y = Float32Array.from(x); const ramp = Math.max(1, Math.min(a - from, Math.round(sr * 0.2)));
  for (let i = from; i < y.length; i++) { const j = i < b ? i : a + ((i - b) % (b - a)); const p = (j - from) / hop; const k = Math.min(N - 2, Math.floor(p)); const e = env[k] + (env[k + 1] - env[k]) * (p - k); const g = Math.max(0.4, Math.min(2.5, t / (e + 1e-6))); const w = Math.min(1, (i - from) / ramp); y[i] = x[i] * (1 + (g - 1) * w); }
  return y;
}
