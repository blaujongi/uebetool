// Tempo-Ziele ohne Mikrofon: Jeder Durchlauf zählt, nach „need“ Durchläufen kommt das nächste Tempo mit neuem Einzählen.
import { Progress } from './modes.js';

/** Steuert einen laufenden Player. o: Programm (Tempi je Schlag, q Viertel je Schlag), ui(progress, geändert) */
export class SelfRun {
  constructor(o, ui = () => {}) { this.o = o; this.q = o.q || 1; this.prog = new Progress(o); this.ui = ui; this.jump = 0; }
  get bpm() { return this.prog.bpm * this.q; }
  /** Alle Tempi sind geschafft; das letzte läuft trotzdem weiter */
  get done() { return this.o.mode !== 'speed' && this.prog.atEnd && this.prog.streak >= this.prog.o.need; }
  get last() { return this.prog.streak + 1 >= this.prog.o.need; }
  /** Vom Player für jeden geplanten Abschnitt aufgerufen; das letzte Tempo läuft, bis jemand stoppt */
  segment(s, player) {
    if (this.o.mode === 'speed') return true;
    if (this.after) { this.after = false; const p = this.prog; const old = p.bpm; if (this.jump < 0) p.back(); else { if (this.jump > 0) p.streak = Math.max(0, p.o.need - 1); p.pass('erfolg'); } this.jump = 0; if (p.bpm !== old) player.clock.set(s.t, this.bpm); this.ui(p, p.bpm !== old); }
    if (s.type === 'pass') { this.after = true; this.plan(player); } return true;
  }
  /** Vor einem Tempowechsel wird neu eingezählt */
  plan(player) { const p = this.prog; player.o.gap = this.jump < 0 || (!p.atEnd && (this.jump > 0 || this.last)) ? 0.8 : 0; }
  /** Nach dem laufenden Durchlauf eine Stufe weiter (1) oder zurück (−1) */
  go(d, player) { if (d > 0 && this.prog.atEnd) return false; this.jump = d; this.plan(player); return true; }
  /** Tempo von Hand: gilt sofort, die Durchläufe zählen neu */
  setTempo(v, player) { this.prog.bpm = v; this.prog.resetStreak(); player.setTempo(this.bpm); this.plan(player); this.ui(this.prog, true); }
}
