// Lesezeit der Notenerkennung: zählt nur, wenn das Übetool vorn ist. Im Hintergrund hält Android die Erkennung meist an.
/** Anteil einer Seite: 0 bis 1. seg: Teilbilder der Zeilensuche, staffs: fertige Zeilen, want: erwartete Zeilen */
export const share = ({ stage, seg = 0, staffs = 0, want = 10 }) => (stage === 'staff' || staffs ? Math.min(0.97, 0.35 + (0.62 * staffs) / Math.max(1, want)) : stage === 'segment' ? 0.03 + 0.3 * Math.min(1, seg / 6) : 0.02);
export class ReadClock {
  constructor(now, front = true) { this.last = now; this.front = front; this.read = 0; this.away = 0; this.at = 0; this.done = 0; this.spent = 0; this.mark = 0; }
  /** Sekundentakt und jeder Wechsel zwischen vorn und Hintergrund. Eine Lücke von über 10 s heißt: Das Gerät hat geschlafen. */
  tick(now, front) { const d = Math.max(0, now - this.last) / 1000; if (this.front && d < 10) this.read += d; else this.away += d; this.last = now; this.front = front; }
  /** Fortschritt at in Seiten (2,4 = dritte Seite zu 40 %). Sprünge ohne Zeitaufwand stammen aus gemerkten Ergebnissen und sagen nichts über das Tempo */
  step(at) { const d = this.read - this.mark; if (at > this.at) { if (d >= 0.5) { this.done += at - this.at; this.spent += d; } this.at = at; this.mark = this.read; } }
  /** Restliche Sekunden oder null, solange es für eine Schätzung zu früh ist */
  left(total) { return this.done < 0.25 || this.spent < 20 ? null : ((total - this.at) * this.spent) / this.done; }
}
export const span = (s) => { const m = Math.round(s / 60); return s < 60 ? `${Math.round(s)} s` : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
/** Schätzung als Spanne in Minuten */
export function rest(s) { if (s === null) return ''; if (s < 90) return 'Noch etwa 1 bis 2 min.'; const g = s > 1800 ? 5 : 1; const lo = Math.max(1, Math.floor((s * 0.85) / 60 / g) * g); const hi = Math.max(lo + 1, Math.ceil((s * 1.25) / 60 / g) * g); return hi < 100 ? `Noch etwa ${lo} bis ${hi} min.` : `Noch etwa ${span(lo * 60)} bis ${span(hi * 60)}.`; }
/** Stillstand erkennen: Nach dunklem Bildschirm antwortet die Erkennung manchmal nicht mehr. Gezählt wird nur Stille, während das Übetool vorn ist, auch über mehrere kurze Besuche hinweg. */
export class Stall {
  constructor(now, front = true) { this.last = now; this.front = front; this.quiet = 0; this.longest = 0; this.paused = false; this.steps = 0; }
  tick(now, front) { const d = Math.max(0, now - this.last) / 1000; if (this.front && d < 15) this.quiet += d; else this.paused = true; this.last = now; this.front = front; }
  /** Ein Lebenszeichen. work: ein Rechenschritt ist fertig (nicht nur Laden) */
  beat(now, front, work = true) { this.tick(now, front); if (work) { this.steps++; if (!this.paused) this.longest = Math.max(this.longest, this.quiet); } this.quiet = 0; this.paused = false; }
  /** So viele Sekunden Stille sind noch in Ordnung: viermal der bisher längste Schritt, nach einer Pause dreimal */
  get limit() { return this.steps < 3 ? 240 : Math.min(240, Math.max(this.paused ? 45 : 75, (this.paused ? 3 : 4) * this.longest)); }
  get stuck() { return this.quiet > this.limit; }
}
