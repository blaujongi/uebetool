// Mehrstimmige Bewertung. MIDI: jeder Akkordton einzeln. Mikrofon: nur Einsatz + Obertonprüfung, siehe docs/PRUEFUNG.md.
import { onsetTol, expected } from './grade.js'; import { midiName } from '../core/model.js'; import { ART } from '../core/timeline.js';
export function gradePoly(exp, ev, r, now = Infinity, durs = null) {
  const used = new Set(); const single = [];
  const notes = exp.map((e, i) => {
    const tol = onsetTol(r, e.beat); const win = Math.max(0.2, Math.min(0.8, e.beat * 0.6)); const why = []; const miss = []; let pend = false; const ons = []; const A = ART[e.art] || ART.plain;
    e.midis.forEach((m, k) => {
      let b = -1; ev.forEach((v, j) => { if (!used.has(j) && v.midi === m && Math.abs(v.on - e.on) < win && (b < 0 || Math.abs(v.on - e.on) < Math.abs(ev[b].on - e.on))) b = j; });
      if (b < 0) { if (now < e.on + Math.max(tol, 0.2)) pend = true; else miss.push(m); return; } used.add(b); const v = ev[b]; ons.push(v.on - e.on);
      if (r.useOnset && Math.abs(v.on - e.on) > tol) why.push(v.on > e.on ? 'zu spät' : 'zu früh');
      if (r.useDur) { const len = durs ? durs[i][k] : e.len; const T = r.dur / 100; if (v.off === null) { if (now > e.on + len * (A.max + T) + 0.05 && e.rest) why.push('zu lang'); else pend = true; } else { const q = (v.off - v.on) / len; if (q < A.min - T - 0.03 / len) why.push('zu kurz'); else if (q > A.max + T + 0.03 / len && e.rest) why.push('zu lang'); } }
    });
    if (miss.length) { if (miss.length === e.midis.length) why.unshift('ausgelassen'); else why.unshift('fehlt: ' + miss.map(midiName).join(', ')); }
    void single; return { state: why.length ? 'bad' : pend ? null : 'ok', why: [...new Set(why)], hint: [], d: { on: ons.length ? ons.reduce((a, b) => a + b, 0) / ons.length : undefined }, miss: miss.length === e.midis.length };
  });
  const extra = ev.filter((v, j) => !used.has(j) && now > v.on + 0.35).map((v) => { let b = 0; exp.forEach((e, i) => { if (Math.abs(e.on - v.on) < Math.abs(exp[b].on - v.on)) b = i; }); return { on: v.on, midi: v.midi, i: b }; });
  // Falscher Ton im Akkord statt bloß „fehlt“ benennen
  for (const x of extra) { const n = notes[x.i]; if (n?.why.length && /fehlt|ausgelassen/.test(n.why[0]) && Math.abs(x.on - exp[x.i].on) < 0.25) n.why[0] = n.why[0].replace('ausgelassen', 'falscher Ton') + ` (${midiName(x.midi)} gespielt)`; }
  return { notes, extra };
}
void expected;
