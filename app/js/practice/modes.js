// Tempologik der Trainingsmodi (rein, ohne Audio)
const S = 5;
export const festigenStart = (target) => Math.max(S, Math.floor((target * 0.8) / S + 1e-9) * S);
export const festigenSlowEnd = (target) => (Math.floor(target / S + 1e-9) + 1) * S;
/** Folge der Tempostufen: abwechselnd +up / −down bis zur letzten langsamen Stufe, dann ein letzter schneller Sprung. */
export function festigenSequence(target, start = festigenStart(target), up = 15, down = 10) {
  const end = festigenSlowEnd(target); const err = festigenCheck(start, up, down); if (err) throw new Error(err);
  const seq = [start]; let slow = start;
  if (slow >= end) return [start, start + up];
  while (slow < end) { const fast = slow + up; seq.push(fast); slow = Math.min(end, fast - down); if (slow === end && fast <= end) seq[seq.length - 1] = end + down; seq.push(slow); }
  seq.push(slow + up); return seq;
}
export function festigenCheck(start, up, down) {
  if ([start, up, down].some((x) => x % S || x <= 0)) return 'Start und Sprünge bitte in 5-BPM-Schritten angeben.';
  if (up <= down) return 'Der schnelle Sprung muss größer sein als der langsame, sonst steigt das Tempo nicht.';
  return null;
}
/** Zustand eines Tempoprogramms. mode: 'standard' | 'festigen' | 'speed' */
export class Progress {
  constructor(o) { this.o = { need: 3, step: 5, start: 60, target: 100, up: 15, down: 10, ...o }; this.streak = 0; this.i = 0; this.best = 0; if (o.mode === 'festigen') this.seq = festigenSequence(this.o.target, this.o.start, this.o.up, this.o.down); this.bpm = this.o.start; }
  get atEnd() { return this.o.mode === 'festigen' ? this.i === this.seq.length - 1 : this.o.mode === 'standard' ? this.bpm >= this.o.target : false; }
  /** @param {'erfolg'|'fehler'|'unsicher'} r @returns {boolean} Tempo geändert */
  pass(r) {
    if (r === 'unsicher') return false; if (r === 'fehler') { this.streak = 0; return false; }
    this.streak++; this.best = Math.max(this.best, this.bpm); if (this.o.mode === 'speed' || this.streak < this.o.need) return false;
    if (this.atEnd) return false; this.streak = 0;
    if (this.o.mode === 'festigen') this.bpm = this.seq[++this.i]; else this.bpm = Math.min(this.o.target, this.bpm + this.o.step); return true;
  }
  back() { this.streak = 0; if (this.o.mode === 'festigen') { if (this.i > 0) this.bpm = this.seq[--this.i]; } else this.bpm = Math.max(10, this.bpm - this.o.step); }
  resetStreak() { this.streak = 0; }
  /** Einstellungen während der Sitzung ändern; aktuelles Tempo bleibt, bei Festigen beginnt die Folge neu. */
  update(o) { const re = o.mode === 'festigen' && ['target', 'start', 'up', 'down'].some((k) => k in o && o[k] !== this.o[k]); Object.assign(this.o, o); if (re) { this.seq = festigenSequence(this.o.target, this.o.start, this.o.up, this.o.down); this.i = 0; this.bpm = this.seq[0]; this.streak = 0; } }
}
