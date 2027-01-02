import { A } from './engine.js';
export const midiAvailable = () => 'requestMIDIAccess' in navigator;
/** Sammelt MIDI-Töne als Ereignisse wie die Mikrofonerkennung, aber mehrstimmig und exakt. */
export class MidiIn {
  constructor() { this.events = []; this.held = new Map(); }
  async open() { this.acc = await navigator.requestMIDIAccess(); const bind = () => { this.names = []; for (const i of this.acc.inputs.values()) { this.names.push(i.name); i.onmidimessage = (e) => this.msg(e); } this.onports?.(this.names); }; bind(); this.acc.onstatechange = bind; if (!this.names.length) throw new Error('Kein MIDI-Instrument gefunden. Bitte per USB oder Bluetooth verbinden.'); return this; }
  msg(e) {
    const [s, n, v] = e.data; const c = s & 0xf0; const ts = A.ctx.getOutputTimestamp?.(); const t = ts?.performanceTime ? ts.contextTime + (e.timeStamp - ts.performanceTime) / 1000 : A.ctx.currentTime - (performance.now() - e.timeStamp) / 1000;
    if (c === 0x90 && v) { const ev = { on: t, off: null, midi: n, spread: 0, c: 1, n: 99, db: -30 + v / 4 }; this.held.set(n, ev); this.events.push(ev); } else if (c === 0x80 || c === 0x90) { const ev = this.held.get(n); if (ev) { ev.off = t; this.held.delete(n); } }
    this.on?.(); }
  clear() { this.events = this.events.filter((e) => e.off === null); }
  close() { if (this.acc) for (const i of this.acc.inputs.values()) i.onmidimessage = null; }
}
