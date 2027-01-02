// Notenmodell. Notierte Tonhöhe und klingende Tonhöhe bleiben getrennt:
// Ereignisse speichern nur die notierte Tonhöhe, `part.tr` enthält den Abstand notiert → klingend in Halbtönen.
export const PPQ = 10080; // Teiler für 32stel, 3er-, 5er- und 7er-Teilungen
export const SCHEMA = 1;

let counter = 0;
export const uid = (p = 'e') => p + Date.now().toString(36) + (counter++).toString(36) + Math.floor(Math.random() * 1296).toString(36);
export const clone = (o) => JSON.parse(JSON.stringify(o));

const STEPS = 'CDEFGAB';
const SEMI = [0, 2, 4, 5, 7, 9, 11];
export const stepIndex = (p) => p.o * 7 + STEPS.indexOf(p.s);
export const fromStepIndex = (i, a = 0) => ({ s: STEPS[((i % 7) + 7) % 7], a, o: Math.floor(i / 7) });
export const writtenMidi = (p) => (p.o + 1) * 12 + SEMI[STEPS.indexOf(p.s)] + p.a;
/** Klingende MIDI-Tonhöhe eines notierten Tons (Transposition und Oktavzeichen berücksichtigt). */
export const soundingMidi = (p, part, ev) => writtenMidi(p) + (part.tr || 0) + ottavaSemis(ev);
export const ottavaSemis = (ev) => (ev && ev.ott ? { 8: 12, '-8': -12, 15: 24, '-15': -24 }[ev.ott] || 0 : 0);

const NAMES = { C: 'C', D: 'D', E: 'E', F: 'F', G: 'G', A: 'A', B: 'H' };
/** Deutscher Tonname, z. B. Fis, B, Es. */
export function germanStep(s, a) {
  if (s === 'B') return a === -1 ? 'B' : a === -2 ? 'Heses' : 'H' + 'is'.repeat(Math.max(0, a));
  if (a === 0) return NAMES[s];
  if (a > 0) return NAMES[s] + 'is'.repeat(a);
  if (s === 'E' || s === 'A') return NAMES[s] + (a === -1 ? 's' : 'ses');
  return NAMES[s] + 'es'.repeat(-a);
}
/** Tonname mit deutscher Oktavbezeichnung: F1 → ₁F (Kontra), C2 → C, C3 → c, C4 → c′ */
export function octaveName(name, octave) {
  const up = '₁₂₃'; const sup = ['', '′', '″', '‴', '⁗'];
  if (octave >= 3) return name.toLowerCase() + (sup[octave - 3] ?? '′×' + (octave - 3));
  if (octave === 2) return name;
  return (up[1 - octave] ?? '') + name;
}
export const pitchName = (p) => octaveName(germanStep(p.s, p.a), p.o);
const CHROM = ['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H'];
export const midiName = (m) => octaveName(CHROM[((Math.round(m) % 12) + 12) % 12], Math.floor(Math.round(m) / 12) - 1);
export const midiHz = (m, a4 = 440) => a4 * 2 ** ((m - 69) / 12);
export const hzMidi = (f, a4 = 440) => 69 + 12 * Math.log2(f / a4);

/** Vorzeichen, die eine Tonart für einen Stammton vorgibt. */
export function keyAlter(fifths, step) {
  const sharps = 'FCGDAEB';
  const i = sharps.indexOf(step);
  if (fifths > 0) return i < fifths ? 1 : 0;
  if (fifths < 0) return 6 - i < -fifths ? -1 : 0;
  return 0;
}
const MAJOR = ['Ces', 'Ges', 'Des', 'As', 'Es', 'B', 'F', 'C', 'G', 'D', 'A', 'E', 'H', 'Fis', 'Cis'];
const MINOR = ['as', 'es', 'b', 'f', 'c', 'g', 'd', 'a', 'e', 'h', 'fis', 'cis', 'gis', 'dis', 'ais'];
export const keyName = (f) => `${MAJOR[f + 7]}-Dur / ${MINOR[f + 7]}-Moll`;

export function baseTicks(d) {
  let t = (PPQ * 4) / d.b;
  t = t * (2 - 1 / 2 ** (d.d || 0));
  if (d.t) t = (t * d.t.m) / d.t.n;
  return t;
}
/** Bindebögen, deren Ende fehlt (vom Foto oft halb gelesen): Note → Zahl der offenen Bögen. Sie klingen nicht und stehen nur im Editor. */
/**
 * Bindebögen, die über einen ganzen Takt ohne Noten oder über mehr als 16 Takte reichen, sind falsch zusammengesetzt: Ein Ende wurde nicht
 * gelesen, und ein viel späteres rutschte an seine Stelle. Das falsche Ende fällt weg, der Anfang gilt wieder als „ohne Ende gelesen“.
 * Von Hand geformte Bögen (ev.sp) bleiben. Liefert die Zahl der berichtigten Bögen.
 */
export function tidySlurs(score) {
  let n = 0; for (const part of score.parts) { const nv = Math.max(0, ...part.m.map((m) => m.v.length)); for (let vi = 0; vi < nv; vi++) { const open = []; let empty = 0; part.m.forEach((m, mi) => {
    const ev = m.v[vi]?.ev || []; for (const e of ev) {
      for (let k = e.se || 0; k > 0; k--) { const a = open[open.length - 1]; if (a && !a.e.sp?.[e.id] && (mi - a.mi > 16 || empty > a.empty)) { if (--e.se <= 0) delete e.se; n++; } else open.pop(); }
      for (let k = 0; k < (e.sl || 0); k++) open.push({ e, mi, empty });
    }
    if (!ev.some((e) => e.k === 'n')) empty++;
  }); } } return n;
}
export function openSlurs(part, vi) { const open = []; for (const m of part.m) for (const e of m.v[vi]?.ev || []) { for (let k = 0; k < (e.se || 0); k++) open.pop(); for (let k = 0; k < (e.sl || 0); k++) open.push(e); } const out = new Map(); for (const e of open) out.set(e, (out.get(e) || 0) + 1); return out; }
export const eventTicks = (ev, barTicks) => (ev.gr ? 0 : ev.full ? barTicks : baseTicks(ev.dur));
export const timeTicks = (t) => (PPQ * 4 * t.b) / t.bt;

export function newScore(title = 'Neues Stück') {
  const s = { schema: SCHEMA, id: uid('s'), title, composer: '', parts: [newPart('Stimme', 0)], measures: [] };
  addMeasures(s, 4, { time: { b: 4, bt: 4 } });
  return s;
}
export const newPart = (name, tr = 0, staves = 1, clefs) => ({ id: uid('p'), name, tr, staves, m: [], clefs: clefs || [{ s: 'G', l: 2 }, { s: 'F', l: 4 }].slice(0, staves) });
export const newEvent = (o = {}) => ({ id: uid(), k: 'n', p: [], dur: { b: 4, d: 0 }, ...o });
export const fullRest = () => newEvent({ k: 'r', full: true, dur: { b: 1, d: 0 } });
export function addMeasures(s, n, first = {}, at = s.measures.length) {
  for (let i = 0; i < n; i++) {
    s.measures.splice(at + i, 0, { id: uid('m'), ...(i ? {} : first) });
    for (const part of s.parts) part.m.splice(at + i, 0, { v: Array.from({ length: part.staves }, (_, st) => ({ st, ev: [fullRest()] })) });
  }
  renumber(s);
  return s;
}
/** Auftakte zählen als Takt 0; die Nummern gelten für Auswahl und Anzeige. */
export function renumber(s) {
  let n = s.firstNumber ?? 1;
  // m.no: an dieser Stelle gedruckte Taktzahl; sie gilt auch dann, wenn davor ein Takt fehlt oder zu viel erkannt ist
  s.measures.forEach((m, i) => { if (i === 0 && m.pickup) m.n = 0; else { if (i && m.no) n = m.no; m.n = n++; } });
}
/** Index des ersten Takts jeder Notenzeile, wie auf der Seite */
export const lineStarts = (s) => s.measures.flatMap((m, i) => (!i || m.sys || m.page ? [i] : []));
/** Index des ersten Takts jedes Satzes: Ein neuer Satz beginnt in der Zeile nach einem Schlussstrich */
export const movements = (s) => s.measures.flatMap((m, i) => (!i || ((m.sys || m.page) && s.measures[i - 1].bar === 'final') ? [i] : []));
/** Zählung ohne eingetragene Zeilenzahlen dazwischen: Welche Nummer hätte Takt mi von der vorigen festen Zahl aus? */
export function countedAt(s, mi) { let j = mi - 1; while (j > 0 && !s.measures[j].no) j--; return j < 0 ? s.firstNumber ?? 1 : (s.measures[j].n || 0) + mi - j; }
/**
 * Gedruckte Taktzahl v an Takt mi eintragen (leer: Eintrag entfernen). Weicht sie weit ab, verschiebt sich der ganze Satz;
 * weicht sie wenig ab, hat die Erkennung davor Takte verschluckt oder erfunden, dann gilt sie ab hier.
 * Gezählt wird vom Anfang des Satzes, in dem die Zahl steht. Andere Sätze mit bekannter Zählung bleiben, wie sie sind.
 */
export function numberAt(s, mi, v) {
  const M = s.measures; const up = M[0].pickup ? 1 : 0; const known = (s.firstNumber || 1) > 1 || M.some((m) => m.no); const S = movements(s); const A = S.filter((x) => x <= mi).pop(); const B = S.find((x) => x > mi) ?? M.length;
  if (!mi) s.firstNumber = v || 1; else if (!v) delete M[mi].no; else {
    if (Math.abs(v - M[mi].n) > (known ? 12 : 4)) {
      const f = v - (mi - A) + (A ? 0 : up); if (known && B < M.length) M[B].no ||= M[B].n;
      if (f >= 1) { for (let i = A; i < B; i++) if (Math.abs((M[i].no || 0) - f - (i - A)) > 12) delete M[i].no; if (A) M[A].no = f; else s.firstNumber = f; if (A && !known && f - A >= 1) s.firstNumber = f - A + up; }
    } M[mi].no = v;
  }
  if (s.firstNumber > 1 && up) { delete M[0].pickup; M[0].irr = true; if (mi && M[mi].no) s.firstNumber = Math.max(1, s.firstNumber - 1); }
  if (!mi) for (let i = 1; i < B; i++) if (M[i].no && Math.abs(M[i].no - (s.firstNumber + i)) > 12) delete M[i].no; renumber(s);
}

/** Geltende Taktart, Tonart und Schlüssel je Takt. */
export function contexts(score, part) {
  let time = { b: 4, bt: 4 }; let key = 0; const clefs = clone(part?.clefs || [{ s: 'G', l: 2 }]);
  return score.measures.map((m, i) => {
    if (m.time) time = m.time;
    const pm = part?.m[i];
    if (pm?.key !== undefined) key = pm.key;
    if (pm?.clef) for (const [st, c] of Object.entries(pm.clef)) clefs[st] = c;
    const out = { time, key, clefs: clefs.slice() };
    if (pm) for (const v of pm.v) for (const e of v.ev) if (e.clef) clefs[v.st] = e.clef;
    return out;
  });
}
export const voiceTicks = (v, bar) => v.ev.reduce((a, e) => a + eventTicks(e, bar), 0);
/** Länge jedes Takts. Auftakte und bewusst unregelmäßige Takte folgen ihrem Inhalt. */
export function measureTicks(score) {
  let time = { b: 4, bt: 4 };
  return score.measures.map((m, i) => {
    if (m.time) time = m.time;
    const nominal = timeTicks(time);
    let content = 0;
    for (const p of score.parts) for (const v of p.m[i].v) content = Math.max(content, voiceTicks(v, m.pickup || m.irr ? 0 : nominal));
    if ((m.pickup || m.irr) && content > 0) return Math.round(content);
    return Math.max(nominal, Math.round(content));
  });
}
export const fracLabel = (ticks) => {
  const q = ticks / PPQ; const w = Math.floor(q + 1e-6); const r = q - w;
  const f = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']].find(([x]) => Math.abs(x - r) < 1e-3);
  return f ? (w || !f[1] ? w : '') + f[1] : q.toFixed(2).replace('.', ',');
};
/** Prüft Taktlängen. Liefert je Problem Takt, Stimme und verständlichen Text. */
export function checkMeasures(score) {
  const out = []; let time = { b: 4, bt: 4 };
  score.measures.forEach((m, i) => {
    if (m.time) time = m.time;
    const nominal = timeTicks(time);
    score.parts.forEach((p, pi) => p.m[i].v.forEach((v, vi) => {
      const t = voiceTicks(v, nominal);
      if (Math.abs(t - nominal) <= 2) return;
      if ((m.pickup || m.irr) && t < nominal) return;
      if (!v.ev.length && vi > 0) return;
      out.push({ mi: i, pi, vi, have: t, want: nominal, why: `Taktlänge: ${fracLabel(t)} statt ${fracLabel(nominal)} Viertel` });
    }));
  });
  return out;
}
export function findEvent(score, id) {
  for (let pi = 0; pi < score.parts.length; pi++) {
    const p = score.parts[pi];
    for (let mi = 0; mi < p.m.length; mi++) for (let vi = 0; vi < p.m[mi].v.length; vi++) {
      const ei = p.m[mi].v[vi].ev.findIndex((e) => e.id === id);
      if (ei >= 0) return { part: p, pi, mi, vi, ei, voice: p.m[mi].v[vi], ev: p.m[mi].v[vi].ev[ei] };
    }
  }
  return null;
}
/** Kurze Prüfsumme eines Taktinhalts; verankert Anmerkungen und erkennt spätere Änderungen. */
export function measureHash(score, pi, mi) {
  if (pi === 'alle') return score.parts.map((_, i) => measureHash(score, i, mi)).join('.');
  const m = score.parts[pi]?.m[mi]; if (!m) return '';
  const s = JSON.stringify(m.v.map((v) => v.ev.map((e) => [e.k, e.p, e.dur, e.full, e.tie, e.gr])));
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
/** Prüfsumme aller Sollnoten eines Bereichs (für das Zurücksetzen der Erfolgsserie). */
export const rangeHash = (score, pi, from, to) => {
  let s = String(score.parts[pi]?.tr) + JSON.stringify(score.measures.slice(from, to + 1).map((m) => [m.time, m.rs, m.re, m.volta]));
  for (let i = from; i <= to; i++) s += measureHash(score, pi, i) + JSON.stringify(score.parts[pi].m[i].v.map((v) => v.ev.map((e) => [e.art, e.ott, e.sl, e.se])));
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};
