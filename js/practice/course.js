// Intonation über längere Zeit: Messpunkte sammeln und zusammenfassen. Reine Rechnung ohne Oberfläche.
import { med } from './intonation.js';
/** Länge eines Messpunkts in Sekunden */
export const BIN = 0.25;
/** Fasst einzelne Messungen zu Punkten von einer Viertelsekunde zusammen; Übergänge zwischen Tönen fallen weg */
export class Course {
  constructor(points = []) { this.points = points; this.bin = []; this.t0 = null; this.now = 0; }
  /** t: Zeit der Audiouhr, c: Cent, m: Zielton */
  push(t, c, m) { if (this.t0 === null) this.t0 = t; const k = Math.floor((t - this.t0) / BIN); if (this.bin.length && this.k !== k) this.flush(); this.k = k; this.bin.push({ c, m }); }
  /** Zeit läuft weiter, auch in Pausen */
  tick(t) { if (this.t0 === null) this.t0 = t; this.now = t - this.t0; if (this.bin.length && Math.floor(this.now / BIN) !== this.k) this.flush(); }
  flush() { const b = this.bin; this.bin = []; if (b.length < 3 || b.some((x) => x.m !== b[0].m)) return; this.points.push({ t: Math.round(this.k * BIN * 100) / 100, c: Math.round(med(b.map((x) => x.c)) * 10) / 10, m: b[0].m }); }
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
/**
 * Kennzahlen: sek (gespielte Zeit), gut (Anteil im grünen Bereich), c (mittlere Abweichung), notes je Ton,
 * drift (Cent Änderung vom ersten zum letzten Drittel, nur aus Tönen, die in beiden vorkommen; null, wenn zu wenig gespielt wurde)
 */
export function summary(points, tol) {
  const n = points.length; if (!n) return null; const by = new Map(); for (const p of points) { if (!by.has(p.m)) by.set(p.m, []); by.get(p.m).push(p.c); }
  const notes = [...by].map(([m, c]) => ({ m, c: mean(c), sek: c.length * BIN, gut: c.filter((x) => Math.abs(x) <= tol).length / c.length })).sort((a, b) => a.m - b.m);
  let drift = null; const a = points[0].t; const len = points[n - 1].t - a; if (len >= 30) { const first = new Map(); const lastM = new Map(); for (const p of points) { const g = p.t < a + len / 3 ? first : p.t > a + (len * 2) / 3 ? lastM : null; if (g) { if (!g.has(p.m)) g.set(p.m, []); g.get(p.m).push(p.c); } } let w = 0; let s = 0; for (const [m, x] of first) { const y = lastM.get(m); if (!y) continue; const k = Math.min(x.length, y.length); w += k; s += k * (mean(y) - mean(x)); } if (w >= 8) drift = s / w; }
  return { sek: n * BIN, gut: points.filter((p) => Math.abs(p.c) <= tol).length / n, c: mean(points.map((p) => p.c)), notes, drift };
}
/** Zum Speichern ausdünnen */
export const thin = (points, max = 1200) => { const k = Math.ceil(points.length / max); return k > 1 ? points.filter((_, i) => i % k === 0) : points; };
