// Tonhöhenerkennung (YIN mit FFT-Beschleunigung) und Tonverfolgung. Läuft im Worker und in Node-Tests.
export class FFT {
  constructor(n) {
    this.n = n; this.cos = new Float64Array(n / 2); this.sin = new Float64Array(n / 2); this.rev = new Uint32Array(n);
    for (let i = 0; i < n / 2; i++) { this.cos[i] = Math.cos((2 * Math.PI * i) / n); this.sin[i] = Math.sin((2 * Math.PI * i) / n); }
    const b = Math.log2(n); for (let i = 0; i < n; i++) { let r = 0; for (let k = 0; k < b; k++) r |= ((i >> k) & 1) << (b - 1 - k); this.rev[i] = r; }
  }
  run(re, im) {
    const { n, rev, cos, sin } = this;
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let s = 2; s <= n; s <<= 1) { const h = s >> 1; const st = n / s; for (let i = 0; i < n; i += s) for (let k = 0, w = 0; k < h; k++, w += st) { const a = i + k; const b = a + h; const c = cos[w]; const d = sin[w]; const x = re[b] * c + im[b] * d; const y = im[b] * c - re[b] * d; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  }
}
const ffts = new Map(); export const getFFT = (n) => ffts.get(n) || ffts.set(n, new FFT(n)).get(n);

/** Fensterlänge für einen tiefsten Ton: etwa zwei Perioden Integrationslänge plus größte Verschiebung */
export const frameSize = (sr, fmin) => Math.max(Math.ceil(sr * 0.0105), Math.ceil((sr / fmin) * 3.1));
/** @returns {{f:number, c:number}} Frequenz in Hz und Klarheit 0–1 (f = 0: kein Ton) */
export function yin(x, sr, fmin, fmax) {
  const tauMax = Math.min(Math.ceil(sr / fmin) + 2, Math.floor(x.length / 2)); const tauMin = Math.max(2, Math.floor(sr / fmax)); const W = x.length - tauMax;
  let n = 1; while (n < x.length + W) n <<= 1; const F = getFFT(n);
  const ar = new Float64Array(n); const ai = new Float64Array(n); let mean = 0; for (let i = 0; i < x.length; i++) mean += x[i]; mean /= x.length;
  // Korrelation des vorderen Fensters mit dem gesamten Rahmen; beide reellen Signale in einer FFT
  for (let i = 0; i < x.length; i++) ar[i] = x[i] - mean; for (let i = 0; i < W; i++) ai[i] = x[i] - mean;
  F.run(ar, ai); const br = new Float64Array(n); const bi = new Float64Array(n);
  for (let k = 0; k < n; k++) { const j = (n - k) & (n - 1); const xr = (ar[k] + ar[j]) / 2; const xi = (ai[k] - ai[j]) / 2; const wr = (ai[k] + ai[j]) / 2; const wi = (ar[j] - ar[k]) / 2; br[k] = xr * wr + xi * wi; bi[k] = -(xi * wr - xr * wi); }
  F.run(br, bi);
  let e0 = 0; for (let i = 0; i < W; i++) e0 += (x[i] - mean) ** 2; let e = e0; let run = 0; const d = new Float64Array(tauMax + 1); d[0] = 1;
  if (e0 < 1e-12) return { f: 0, c: 0 };
  for (let t = 1; t <= tauMax; t++) { e += (x[t + W - 1] - mean) ** 2 - (x[t - 1] - mean) ** 2; const diff = Math.max(0, e0 + e - (2 * br[t]) / n); run += diff; d[t] = run > 0 ? (diff * t) / run : 1; }
  // Bestes Minimum suchen, dann das früheste fast gleich gute: verhindert Sprünge auf starke Obertöne und auf Unteroktaven
  let m = 1; for (let t = tauMin; t < tauMax; t++) if (d[t] < m) m = d[t];
  if (m > 0.5) return { f: 0, c: 0 };
  let best = -1; const lim = Math.min(0.5, m + 0.035); for (let t = tauMin; t < tauMax; t++) if (d[t] <= lim && d[t] <= d[t - 1] && d[t] <= d[t + 1]) { best = t; break; }
  if (best < 0) return { f: 0, c: 0 };
  const a = d[best - 1]; const b = d[best]; const c = d[best + 1] ?? b; const den = a + c - 2 * b; const off = den > 1e-9 ? (a - c) / (2 * den) : 0;
  return { f: sr / (best + Math.max(-1, Math.min(1, off))), c: Math.max(0, 1 - b) };
}
export const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Wandelt einen Audiostrom in Messrahmen um: Zeit, Pegel (dB), Tonhöhe, Klarheit, Anteil hoher Frequenzen */
export class FrameStream {
  constructor(sr, { fmin = 60, fmax = 2000, pitched = true } = {}) {
    this.sr = sr; this.fmin = fmin; this.fmax = fmax; this.pitched = pitched; this.hop = Math.round(sr * 0.005); this.size = pitched ? frameSize(sr, fmin) : Math.round(sr * 0.02);
    this.env = pitched ? Math.round(sr * Math.min(0.03, Math.max(0.01, 1.02 / fmin))) : Math.round(sr * 0.005); this.buf = new Float32Array(this.size * 4 + 8192); this.n = 0; this.t0 = null; this.k = 0; this.lp = 0; this.peak = 0;
  }
  /** @param {Float32Array} x @param {number} t Zeit des ersten Samples in Sekunden */
  push(x, t) {
    const out = []; if (this.t0 === null) this.t0 = t - this.n / this.sr;
    if (this.n + x.length > this.buf.length) { const b = new Float32Array((this.n + x.length) * 2); b.set(this.buf.subarray(0, this.n)); this.buf = b; }
    this.buf.set(x, this.n); this.n += x.length; this.t0 = t + x.length / this.sr - this.n / this.sr;
    let i = this.next ?? 0;
    for (; i + this.size <= this.n; i += this.hop) {
      const fr = this.buf.subarray(i, i + this.size); const c = i + this.size / 2; const e = this.buf.subarray(Math.round(c - this.env / 2), Math.round(c + this.env / 2));
      let s = 0; let hf = 0; let pk = 0; for (let j = 0; j < e.length; j++) { const v = e[j]; s += v * v; if (j) { const h = v - e[j - 1]; hf += h * h; } const a = Math.abs(v); if (a > pk) pk = a; }
      const db = 10 * Math.log10(s / e.length + 1e-12); const o = { t: this.t0 + c / this.sr, db, hf: 10 * Math.log10(hf / e.length + 1e-12), pk, m: 0, c: 0 };
      if (this.pitched && db > -75 && this.k++ % 2 === 0) { const p = yin(fr, this.sr, this.fmin, this.fmax); if (p.f) { o.m = 69 + 12 * Math.log2(p.f / 440); o.c = p.c; } o.p = true; }
      out.push(o);
    }
    const keep = Math.max(0, i - 0); this.next = 0; this.buf.copyWithin(0, keep, this.n); this.n -= keep; this.t0 += keep / this.sr; return out;
  }
}

/**
 * Erkennt Einsätze, Tonenden und Tonhöhen aus Messrahmen.
 * Ereignis: {on, off, midi, spread, c, db, n, soft}
 */
export class NoteTracker {
  constructor({ gate = -50, pitched = true, minC = 0.8, dip = 5, minLen = 0.03, fmin = 60, refractory = 0.045 } = {}) {
    Object.assign(this, { gate, pitched, minC, dip, minLen, fmin, refractory }); this.events = []; this.cur = null; this.h = []; this.cand = []; this.lowAt = null;
  }
  push(f) {
    const H = this.h; H.push(f); if (H.length > 80) H.shift(); const c = this.cur;
    if (!this.pitched) return this.perc(f);
    if (!c) {
      // Ausklang des letzten Tons nicht als neuen Einsatz werten: erst wieder leise werden oder deutlich ansteigen
      if (this.tail !== null && this.tail !== undefined) { this.tail = Math.min(this.tail, f.db); if (this.tail < this.gate - 4 || f.db > this.tail + 8) this.tail = null; else { this.above = 0; return; } }
      if (f.db > this.gate) { this.above = (this.above || 0) + 1; if (this.above === 1) this.t1 = f.t; if (this.above >= 3) this.open(this.t1, f); } else this.above = 0;
      return;
    }
    c.peak = Math.max(c.peak, f.db); c.recent = c.recent === undefined ? f.db : Math.max(f.db, c.recent - 0.12);
    // Neuer Ansatz auf gleichem Ton: Pegel fällt deutlich und steigt rasch wieder
    if (c.min === undefined || f.db < c.min) { c.min = f.db; c.minT = f.t; } else if (f.db > c.min + 0.5 && c.recent - c.min < this.dip) { c.min = Math.min(c.min + 0.4, f.db); }
    const fell = c.recent - c.min;
    if (fell >= this.dip && f.db - c.min >= this.dip * 0.8 && f.t - c.minT < 0.12 && f.t - c.on > this.refractory + 0.03) { const at = this.riseTime(c.minT, f.t); this.close(c.minT); this.open(at, f, true); return; }
    if (f.db < this.gate - 4 || f.db < c.body() - 26) { this.lowN = (this.lowN || 0) + 1; if (this.lowN >= 3) { this.close(this.fallTime(c)); this.above = 0; this.tail = f.db; } return; } this.lowN = 0;
    if (f.p && f.c >= this.minC) {
      if (c.ms.length < 3) { c.ms.push(f.m); c.ts.push(f.t); c.cs.push(f.c); return; }
      const ref = median(c.ms.slice(-15));
      if (Math.abs(f.m - ref) < 0.6) { c.ms.push(f.m); c.ts.push(f.t); c.cs.push(f.c); this.cand = []; } else {
        const K = this.cand; if (K.length && Math.abs(f.m - median(K.map((x) => x.m))) > 0.45) K.length = 0; K.push(f);
        // Gebundener Tonwechsel: neue stabile Tonhöhe über mehrere Rahmen
        const need = Math.max(4, Math.ceil(2.2 / (440 * 2 ** ((f.m - 69) / 12)) / 0.01));
        if (K.length >= Math.min(8, need)) {
          const last = c.ts[c.ts.length - 1]; const at = (last + K[0].t) / 2; const start = c.ts[0];
          if (last - start < 0.03 && c.ms.length < 5) { c.ms = K.map((x) => x.m); c.ts = K.map((x) => x.t); c.cs = K.map((x) => x.c); } // Einschwingen, kein eigener Ton
          else { this.close(at); this.open(at, f, true, true); const n = this.cur; n.ms = K.map((x) => x.m); n.ts = K.map((x) => x.t); n.cs = K.map((x) => x.c); }
          this.cand = [];
        }
      }
    }
  }
  perc(f) {
    const H = this.h; const past = H.slice(-9, -2).map((x) => x.db); const base = past.length ? Math.min(...past) : -90; const c = this.cur;
    // Nachklang fällt rasch; nur was deutlich darüber liegt, ist ein neuer Schlag
    this.ring = Math.max(f.db, (this.ring ?? -90) - 0.22); const over = f.db >= this.ring - 2.5 || !this.lastOn;
    if (f.db > this.gate && over && f.db - base > 7 && (!this.lastOn || f.t - this.lastOn > this.refractory)) { if (c) this.close(f.t); const at = this.riseTime(f.t - 0.03, f.t); this.lastOn = at; this.open(at, f); } else if (this.cur) { this.cur.peak = Math.max(this.cur.peak, f.db); if (f.t - this.cur.on > 0.12) this.close(f.t); }
  }
  riseTime(a, b) { const w = this.h.filter((x) => x.t >= a - 0.012 && x.t <= b); if (!w.length) return b; const hi = Math.max(...w.map((x) => x.db)); const lo = Math.min(...w.map((x) => x.db)); return (w.find((x) => x.db >= lo + (hi - lo) * 0.5) || w[w.length - 1]).t; }
  fallTime(c) { const b = c.body() - 14; for (let i = this.h.length - 1; i > 0; i--) if (this.h[i - 1].db >= b && this.h[i].db < b) return Math.max(c.on + 0.01, this.h[i].t); return this.h[this.h.length - 1].t; }
  open(t, f, exact = false, legato = false) {
    const H = this.h; const tr = this;
    this.cur = { on: t, off: null, ms: [], ts: [], cs: [], peak: f.db, exact, legato, lv: [], body() { const w = tr.h.filter((x) => x.t > this.on + 0.02).map((x) => x.db); return w.length > 4 ? Math.max(median(w), this.peak - 12) : this.peak; } };
    void H; this.lowN = 0; this.cand = []; this.events.push(this.cur); this.above = 0;
  }
  close(t) { const c = this.cur; if (!c) return; c.off = Math.max(t, c.on + 0.005); this.cur = null; this.above = 0; if (this.pitched && c.off - c.on < this.minLen && !c.ms.length) this.events.pop(); }
}
/**
 * Passt die Pegelschwelle laufend an den Ruhepegel an. Tablet-Mikrofone ohne automatische Verstärkung liefern sehr leise Signale,
 * eine feste Schwelle würde dort richtig gespielte Töne übergehen.
 */
export class AutoGate {
  constructor(start = -56, { min = -72, max = -34, over = 10 } = {}) { Object.assign(this, { gate: start, min, max, over, floor: null, b: [], t: null }); }
  push(f) {
    this.t ??= f.t; this.b.push(f.db); if (f.t - this.t < 0.25) return this.gate; const m = median(this.b); this.b = []; this.t = f.t;
    // Ruhe sofort übernehmen, bei Dauerspiel nur langsam steigen (0,4 dB je Sekunde)
    this.floor = this.floor === null ? m : m < this.floor ? m : this.floor + Math.min(0.1, m - this.floor); this.gate = Math.max(this.min, Math.min(this.max, this.floor + this.over)); return this.gate;
  }
}
/** Verdichtet ein laufendes oder beendetes Ereignis zu Messwerten */
export function measure(ev) {
  // Einschwingen auslassen, wenn genug Messwerte vorliegen
  const n = ev.ms.length; const skip = n > 8 ? Math.min(4, Math.floor(n / 4)) : 0; const m = ev.ms.slice(skip, n > 12 ? n - 2 : n); const mid = median(m);
  return { on: ev.on, off: ev.off, midi: mid, spread: m.length ? median(m.map((x) => Math.abs(x - mid))) * 100 : 0, c: ev.cs.length ? median(ev.cs) : 0, n, db: ev.peak, legato: ev.legato };
}
/**
 * Fasst Anblasgeräusch und eigentlichen Ansatz zusammen und verwirft leise Vorgeräusche.
 * Ein sehr schneller zweiter Ansatz (< 75 ms) gehört zum selben Ton.
 */
export function tidy(list, now = Infinity) {
  const out = [];
  for (const e of list) {
    const p = out[out.length - 1];
    if (p) {
      const gap = e.on - p.on; const same = !Number.isFinite(p.midi) || !Number.isFinite(e.midi) || Math.abs(p.midi - e.midi) < 0.8 || p.n < 4 || (p.off !== null && p.off - p.on < 0.075);
      if (gap < 0.075 && same) { out[out.length - 1] = { ...e, on: e.db - p.db > 5 ? e.on : p.on, legato: p.legato && e.legato }; continue; }
      const len = p.off === null ? Infinity : p.off - p.on; const step = Math.abs(p.midi - e.midi); const rest = e.on - p.off;
      // Ansatz, der erst in die Tonhöhe rutscht (unter einem Halbton) oder ganz kurz in der falschen Oktave anspricht: ein Ton, kein zweiter Einsatz
      if (e.legato && !p.legato && len < 0.15 && (step < 0.8 || (p.n <= 5 && Math.abs(step - 12) < 0.5))) { out[out.length - 1] = { ...e, on: p.on, legato: false }; continue; }
      // Tiefe Töne: Anstoß ohne messbare Tonhöhe, kurzer Einbruch, dann der Ton selbst
      if (p.n < 4 && !Number.isFinite(p.midi) && len < 0.085 && rest < 0.07 && gap < 0.145 && e.midi < 46 && e.db - p.db < 13 && p.db - e.db < 10) { out[out.length - 1] = { ...e, on: p.on, legato: p.legato }; continue; }
      if (gap < 0.2 && e.db - p.db > 13 && (p.n < 8 || !Number.isFinite(p.midi))) { out[out.length - 1] = e; continue; }
      if (e.off !== null && e.off - e.on < 0.06 && p.db - e.db > 13) continue; // Nachklang
    } else if (e.off !== null && e.off - e.on < 0.04 && !Number.isFinite(e.midi)) continue;
    out.push(e);
  }
  // Sehr junge letzte Ereignisse können noch Teil eines Ansatzes sein
  if (out.length && now - out[out.length - 1].on < 0.09 && out[out.length - 1].off === null) out[out.length - 1].young = true;
  return out;
}
