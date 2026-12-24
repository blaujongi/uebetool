import { PPQ } from './model.js';
// Tempo in Viertel pro Minute. Jeder Abschnitt läuft ab t0 linear in realer Zeit von a nach b (Dauer T), danach konstant b.
export class TempoClock {
  constructor(t0, bpm) { this.segs = [{ t0, q0: 0, a: bpm, b: bpm, T: 0 }]; }
  static q(s, t) {
    const x = Math.max(0, t - s.t0); const r = Math.min(x, s.T);
    let q = s.a * r + (s.T > 0 ? ((s.b - s.a) * r * r) / (2 * s.T) : 0);
    if (x > s.T) q += s.b * (x - s.T);
    return s.q0 + q / 60;
  }
  seg(t) { let s = this.segs[0]; for (const x of this.segs) if (x.t0 <= t) s = x; return s; }
  /** Position in Ticks zur Audiozeit t */
  ticks(t) { const s = this.seg(t); return (t < s.t0 ? s.q0 + ((t - s.t0) * s.a) / 60 : TempoClock.q(s, t)) * PPQ; }
  bpm(t) { const s = this.seg(t); const x = Math.max(0, t - s.t0); return x >= s.T ? s.b : s.a + ((s.b - s.a) * x) / s.T; }
  /** Audiozeit zur Position in Ticks (Umkehrung, geschlossen gelöst) */
  time(ticks) {
    const q = ticks / PPQ; let s = this.segs[0]; for (const x of this.segs) if (x.q0 <= q + 1e-9) s = x;
    const d = (q - s.q0) * 60; if (d <= 0) return s.t0 + d / s.a;
    const ramp = s.T ? ((s.a + s.b) / 2) * s.T : 0;
    if (d >= ramp) return s.t0 + s.T + (d - ramp) / s.b;
    const k = (s.b - s.a) / (2 * s.T);
    return s.t0 + (Math.abs(k) < 1e-12 ? d / s.a : (-s.a + Math.sqrt(s.a * s.a + 4 * k * d)) / (2 * k));
  }
  /** Ab Zeit t neues Tempo b (T = 0) oder Steigerung a → b in T Sekunden. */
  set(t, b, a = b, T = 0) {
    const q0 = this.ticks(t) / PPQ;
    this.segs = this.segs.filter((s) => s.t0 < t); this.segs.push({ t0: t, q0, a, b, T });
    if (this.segs.length > 400) this.segs.splice(1, 200);
  }
}
