// Einspielübungen und Tonleitern aus Bausteinen. Nur Rechnen: Aus Instrument und Einstellungen entsteht eine Partitur.
// Alle Übungen werden hier erzeugt (Leiter, Dreiklang, Naturtonreihe …), nichts stammt aus Schulen oder Etüdenheften.
import { PPQ, SCHEMA, uid, newEvent, fromStepIndex, stepIndex, writtenMidi, keyAlter, germanStep, renumber, baseTicks } from './model.js';

export const GROUPS = [['klang', 'Einspielen'], ['leiter', 'Tonleitern'], ['technik', 'Technik'], ['eigen', 'Eigene']];
/** opts: welche Einstellungen es gibt, bpm: Vorgabe in Vierteln, cat: Kategorie im Übeplan */
export const KINDS = {
  lang: { name: 'Lange Töne', info: 'Vier Schläge lauter, zwei leiser, dann atmen', group: 'klang', cat: 'grund', opts: ['key', 'weg'], bpm: 60 },
  natur: { name: 'Naturtöne binden', info: 'Bindungen ohne Ventilwechsel, alle Griffe der Reihe nach', group: 'klang', cat: 'grund', opts: ['teil'], bpm: 66 },
  register: { name: 'Registerwechsel', info: 'Tiefer Ton, dann gebunden ins obere Register', group: 'klang', cat: 'grund', opts: ['key'], bpm: 60 },
  leiter: { name: 'Tonleiter', info: 'Alle Tonarten, Dur, Moll und chromatisch', group: 'leiter', cat: 'technik', opts: ['mode', 'key', 'oct', 'rh', 'art', 'hand'], bpm: 72 },
  terzen: { name: 'Tonleiter in Terzen', info: 'Eins drei, zwei vier, drei fünf …', group: 'leiter', cat: 'technik', opts: ['mode2', 'key', 'oct', 'rh', 'art', 'hand'], bpm: 66 },
  drei: { name: 'Dreiklang', info: 'Gebrochen auf und ab, auch mit kleiner Septime', group: 'leiter', cat: 'technik', opts: ['mode3', 'key', 'oct', 'rh', 'art', 'hand'], bpm: 72 },
  fuenf: { name: 'Fünf Töne', info: 'Fünf Töne auf und ab, dann eine Stufe höher', group: 'technik', cat: 'technik', opts: ['mode2', 'key', 'rh', 'art', 'hand'], bpm: 72 },
  artik: { name: 'Tonwiederholung', info: 'Jeder Ton der Leiter mehrmals, für Zunge oder Finger', group: 'technik', cat: 'technik', opts: ['mode2', 'key', 'rh2', 'art2'], bpm: 72 },
  roll: { name: 'Tonleiter auf jeder Stufe', info: 'Achtel, dann Sechzehntel, jeden Takt eine Stufe höher', group: 'leiter', cat: 'technik', opts: ['mode2', 'key', 'oct', 'art', 'hand'], bpm: 60 },
  tri: { name: 'Tonleiter in Triolen', info: 'cde, def, efg …', group: 'leiter', cat: 'technik', opts: ['mode2', 'key', 'oct', 'art', 'hand'], bpm: 72 },
  drei3: { name: 'Dreiklang in Triolen', info: 'ceg, egc … mit Rückgang', group: 'leiter', cat: 'technik', opts: ['mode4', 'key', 'oct', 'art', 'hand'], bpm: 72 },
  drei4: { name: 'Dreiklang in Sechzehnteln', info: 'cegc, egce … mit Rückgang', group: 'leiter', cat: 'technik', opts: ['mode4', 'key', 'oct', 'art', 'hand'], bpm: 60 },
  quarten: { name: 'Tonleiter in Quarten', info: 'cf, dg, ea …', group: 'leiter', cat: 'technik', opts: ['key', 'oct', 'rh', 'art', 'hand'], bpm: 66 },
  quinten: { name: 'Tonleiter in Quinten', info: 'cg, da, eh …', group: 'leiter', cat: 'technik', opts: ['key', 'oct', 'rh', 'art', 'hand'], bpm: 66 },
  sexten: { name: 'Tonleiter in Sexten', info: 'ca, dh, ec …', group: 'leiter', cat: 'technik', opts: ['key', 'oct', 'rh', 'art', 'hand'], bpm: 66 },
  vierer: { name: 'Viererkette', info: 'cdef, defg …', group: 'leiter', cat: 'technik', opts: ['key', 'oct', 'art', 'hand'], bpm: 60 },
  sept: { name: 'Dominantseptakkord', info: 'c e g b, auf und ab', group: 'leiter', cat: 'technik', opts: ['key', 'oct', 'rh', 'art', 'hand'], bpm: 72 },
  verm: { name: 'Verminderter Septakkord', info: 'h d f as, vom Leitton aus', group: 'leiter', cat: 'technik', opts: ['key', 'oct', 'rh', 'art', 'hand'], bpm: 72 },
  puls: { name: 'Notenwerte im Wechsel', info: 'Viertel, Achtel, Triolen, Sechzehntel und zurück', group: 'klang', cat: 'grund', opts: [], bpm: 66 },
  akzent: { name: 'Wandernder Akzent', info: 'Sechzehntel, die Betonung rückt jeden Takt weiter', group: 'technik', cat: 'technik', opts: [], bpm: 66 },
  gegen: { name: 'Zwischen den Schlägen', info: 'Achtel auf „und“, mit Pausen auf dem Schlag', group: 'technik', cat: 'technik', opts: [], bpm: 72 },
};
const BRASS = { tuba: 29, horn: 29, trompete: 46, posaune: 34, tenorhorn: 34 }; // Grundton der Naturtonreihe ohne Ventil, klingend
const GRIFF = ['leer', '2', '1', '1+2', '2+3', '1+3', '1+2+3'];
/** Naturton n über dem Grundton in Halbtönen (gerundet auf unsere Tonleiter) */
const PART = [0, 0, 12, 19, 24, 28, 31, 34, 36];
/** Unteres Register (notiert) und Sprung in Halbtönen und Stufen: Klarinette überbläst in die Duodezime, die anderen in die Oktave */
const REG = { klarinette: [52, 66, 19, 11], floete: [60, 73, 12, 7], oboe: [62, 72, 12, 7], tenorsax: [62, 73, 12, 7], altsax: [62, 73, 12, 7], fagott: [41, 53, 12, 7] };
const baseId = (p) => p.base || p.id;
/** Welche Übungen passen zu diesem Instrument? */
export function kindsFor(p) {
  if (p.pitched === false) return ['puls', 'akzent', 'gegen']; const id = baseId(p); const keys = p.decay || p.poly;
  return [!keys && 'lang', BRASS[id] && 'natur', REG[id] && 'register', 'leiter', 'drei', 'terzen', 'fuenf', 'artik'].filter(Boolean);
}
/** Übungsformen im Bereich Tonleitern: [Kennung, Name, Beispiel in C, auch in Moll?]. Die ersten fünf sind der Standard. */
export const FORMS = [
  ['roll', 'Tonleiter auf jeder Stufe', 'Achtel, dann Sechzehntel', 1], ['tri', 'Tonleiter in Triolen', 'cde, def …', 1], ['drei', 'Dreiklang', 'auf und ab', 1], ['drei3', 'Dreiklang in Triolen', 'ceg, egc …', 1], ['drei4', 'Dreiklang in Sechzehnteln', 'cegc, egce …', 1],
  ['leiter', 'Tonleiter einfach', 'einmal auf und ab', 1], ['terzen', 'Terzen', 'ce, df, eg …', 0], ['quarten', 'Quarten', 'cf, dg, ea …', 0], ['quinten', 'Quinten', 'cg, da, eh …', 0], ['sexten', 'Sexten', 'ca, dh, ec …', 0], ['chrom', 'Chromatisch', 'alle Halbtöne', 0], ['vierer', 'Viererkette', 'cdef, defg …', 0], ['fuenf', 'Fünf Töne', 'cdefgfed …', 0], ['sept', 'Dominantseptakkord', 'c e g b …', 0], ['verm', 'Verminderter Septakkord', 'h d f as …', 0],
];
export const STANDARD = FORMS.slice(0, 5).map(([k]) => k);
/** Übungen einer Auswahl in Reihenfolge: je Tonart erst Dur, dann die parallele Molltonart. x: { keys, dm: 'dur'|'moll'|'beide', moll: [...], forms, oct, art } */
export function setOf(x, keys = x.keys) {
  const forms = FORMS.filter(([k]) => x.forms.includes(k)); const base = { oct: x.oct, art: x.art }; const out = [];
  for (const f of keys) {
    for (const [k] of forms) if (k === 'chrom') out.push({ kind: 'leiter', o: { ...base, f, mode: 'chrom', rh: '8' } }); else if (x.dm !== 'moll') out.push({ kind: k, o: { ...base, f, mode: 'dur', rh: '8' } });
    if (x.dm !== 'dur') for (const [k, , , m] of forms) if (m) for (const mode of k.startsWith('drei') ? ['moll'] : ['moll', 'harm', 'mel'].filter((q) => x.moll.includes(q))) out.push({ kind: k, o: { ...base, f, mode, rh: '8' } });
  } return out;
}
const MODES = { dur: 'Dur', moll: 'Moll natürlich', harm: 'Moll harmonisch', mel: 'Moll melodisch', chrom: 'chromatisch', dom: 'Dominantseptakkord' };
const minor = (m) => ['moll', 'harm', 'mel'].includes(m);
const FIFTHS = [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1]; const tonicStep = (f, m) => (((minor(m) ? 5 : 0) + 4 * f) % 7 + 7) % 7;
const LETTERS = 'CDEFGAB';
/** Tonart als Name, z. B. „Es-Dur“ oder „c-Moll“; f zählt Quinten (Vorzeichen) */
export function keyLabel(f, mode = 'dur') { const s = LETTERS[tonicStep(f, mode)]; const n = germanStep(s, keyAlter(f, s)); return mode === 'chrom' || mode === 'dom' ? n : minor(mode) ? n.toLowerCase() + '-Moll' : n + '-Dur'; }
/** Reihenfolge im Quintenzirkel; Moll beginnt bei a */
export const keysOf = (mode) => FIFTHS.map((f) => [f, keyLabel(f, mode)]);
export const nextKey = (f) => FIFTHS[(FIFTHS.indexOf(+f) + 1) % FIFTHS.length];

/** Bequemer Tonumfang, notiert: eigene Grenzen oder der Bereich des Mikrofon-Tests */
export function rangeOf(p, own) { if (own) return own; const t = p.test ? [p.test.tief[0], p.test.hoch[1]] : [p.range[0] + 5, p.range[1] - 5]; return t.map((m) => m - (p.tr || 0)); }
/** Weiter Umfang für Tonleitern über mehrere Oktaven: fast der ganze Bereich des Instruments, ganz oben vier Halbtöne Abstand */
export const wideRange = (p, own) => own || [p.range[0], p.range[1] - 4].map((m) => m - (p.tr || 0));
const centre = (p, [lo, hi]) => { const m = p.test ? (p.test.mittel[0] + p.test.mittel[1]) / 2 - (p.tr || 0) : (lo + hi) / 2; return m > lo && m < hi ? m : (lo + hi) / 2; };

const RH = { 4: ['Viertel', 1, { b: 4, d: 0 }], 8: ['Achtel', 2, { b: 8, d: 0 }], t: ['Triolen', 3, { b: 8, d: 0, t: { n: 3, m: 2 } }], 16: ['Sechzehntel', 4, { b: 16, d: 0 }] };
const ART = { bind: 'gebunden', stoss: 'gestoßen', kurz: 'staccato', zwei: 'zwei gebunden, zwei gestoßen' };
const HAND = { r: 'rechte Hand', l: 'linke Hand', b: 'beide Hände' }; const WEG = { leiter: 'Tonleiter aufwärts', ab: 'Halbtöne abwärts', auf: 'Halbtöne aufwärts' };
export const DEFAULT = { f: 0, mode: 'dur', oct: 1, rh: '8', art: 'bind', hand: 'r', weg: 'leiter', teil: '3-4' };
/** Vorgabe je Instrument: transponierende Blechbläser und tiefe Instrumente beginnen in ihrer leichten Tonart */
export const defaults = (kind, p) => ({ ...DEFAULT, f: { tuba: -1, posaune: -2, fagott: -1, gitarre: 1 }[baseId(p)] ?? 0, rh: kind === 'artik' ? '8' : kind === 'drei' ? 't' : '8', art: kind === 'artik' ? 'stoss' : 'bind' });

/** Höhe einer Leiterstufe: Stufe d über dem Grundton t (Stammtonzahl) */
function degree(t, d, f, mode, down) {
  const p = fromStepIndex(t + d); p.a = keyAlter(f, p.s); const k = ((d % 7) + 7) % 7; if (mode === 'harm' && k === 6) p.a++; if (mode === 'mel' && !down && k >= 5) p.a++; return p;
}
const SHARP = [['C', 0], ['C', 1], ['D', 0], ['D', 1], ['E', 0], ['F', 0], ['F', 1], ['G', 0], ['G', 1], ['A', 0], ['A', 1], ['B', 0]]; const FLAT = [['C', 0], ['D', -1], ['D', 0], ['E', -1], ['E', 0], ['F', 0], ['G', -1], ['G', 0], ['A', -1], ['A', 0], ['B', -1], ['B', 0]];
const spell = (m, flat) => { const [s, a] = (flat ? FLAT : SHARP)[((m % 12) + 12) % 12]; return { s, a, o: Math.floor(m / 12) - 1 }; };

/** Grundton so, dass n Oktaven (oder top Stufen) in den Umfang passen und möglichst in der Mitte liegen */
function place(p, R, f, mode, top, low = 0) {
  const s = tonicStep(f, mode); const mid = centre(p, R); const all = []; for (let o = 0; o < 9; o++) { const t = o * 7 + s; const lo = writtenMidi(degree(t, low, f, mode)); const hi = writtenMidi(degree(t, top, f, mode)); all.push({ t, lo, hi, off: Math.abs((lo + hi) / 2 - mid) }); }
  const fit = all.filter((x) => x.lo >= R[0] && x.hi <= R[1]); return fit.length ? fit.sort((a, b) => a.off - b.off)[0].t : null;
}
/** Wie viele Oktaven gehen in dieser Tonart? */
export function octaves(p, R, f, mode) { const top = [1, 2, 3, 4].filter((n) => place(p, R, f, mode, 7 * n) !== null); return top.length ? top : [1]; }

/** Tonfolge einer Übung; der letzte Ton ist der lange Schluss */
function run(kind, p, R, o) {
  if (kind === 'sept') return run('drei', p, R, { ...o, mode: 'dom' }); const m = kind === 'drei' && o.mode === 'dom' ? 'dur' : o.mode; let n = Math.min(o.oct === 'ganz' ? 1 : +o.oct || 1, Math.max(...octaves(p, R, o.f, m)));
  if (kind === 'fuenf' || kind === 'artik') n = 1; const extra = kind === 'fuenf' ? 4 : 0;
  let t = null; let top = 7 * n; if (extra) for (top = 7; top >= 0 && t === null; top--) { t = place(p, R, o.f, m, top + 4); if (t !== null) break; } else t = kind === 'verm' ? place(p, R, o.f, m, top - 1, -1) ?? place(p, [p.range[0] - (p.tr || 0), p.range[1] - (p.tr || 0)], o.f, m, top - 1, -1) : place(p, R, o.f, m, top);
  // Sehr kleiner Umfang: trotzdem eine Oktave ab dem Grundton nahe der Mitte
  if (t === null) { top = 7 * n; const s = tonicStep(o.f, m); const mid = centre(p, R) - 6; t = [...Array(9).keys()].map((k) => k * 7 + s).sort((a, b) => Math.abs(writtenMidi(degree(a, 0, o.f, m)) - mid) - Math.abs(writtenMidi(degree(b, 0, o.f, m)) - mid))[0]; }
  const D = (d, down) => degree(t, d, o.f, m, down); const up = (l) => l.map((d) => D(d)); const dn = (l) => l.map((d) => D(d, true)); const seq = (a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => a + Math.sign(b - a) * i);
  if (kind === 'leiter' && o.mode === 'chrom') { const a = writtenMidi(D(0)); const lim = o.oct === 'ganz' ? [R[0], R[1]] : [a, a + 12 * n]; const l = [...seq(a, lim[1]).map((x) => spell(x, false)), ...(lim[1] > a ? seq(lim[1] - 1, lim[0]) : []).map((x) => spell(x, true))]; return lim[0] < a ? [...l, ...seq(lim[0] + 1, a).map((x) => spell(x, false))] : l; }
  if (kind === 'leiter' && o.oct === 'ganz') { let hi = 7; while (writtenMidi(D(hi + 1)) <= R[1]) hi++; let lo = 0; while (writtenMidi(D(lo - 1, true)) >= R[0]) lo--; return [...up(seq(0, hi)), ...dn(seq(hi - 1, lo)), ...(lo < 0 ? up(seq(lo + 1, 0)) : [])]; }
  const wide = { terzen: 2, quarten: 3, quinten: 4, sexten: 5 }[kind]; if (wide) { const a = []; for (let d = 0; d <= top - wide; d++) a.push(D(d), D(d + wide)); for (let d = top - 1; d >= wide; d--) a.push(D(d, true), D(d - wide, true)); return a; }
  if (kind === 'tri' || kind === 'vierer') { const w = kind === 'tri' ? 3 : 4; const a = []; for (let d = 0; d <= top - w + 1; d++) a.push(...up(seq(d, d + w - 1))); for (let d = top; d >= w - 1; d--) a.push(...dn(seq(d, d - w + 1))); return [...a, D(0)]; }
  if (kind === 'drei3' || kind === 'drei4') { const w = kind === 'drei3' ? 3 : 4; const c = [...Array(n).keys()].flatMap((k) => [0, 2, 4].map((x) => x + 7 * k)).concat(7 * n); const g = []; for (let i = 0; i + w <= c.length; i++) g.push(c.slice(i, i + w)); return [...g.flat(), ...g.reverse().flatMap((x) => [...x].reverse()), 0].map((d) => D(d)); }
  if (kind === 'verm') { const st = [...Array(n).keys()].flatMap((k) => [-1, 1, 3, 5].map((x) => x + 7 * k)).concat(7 * n - 1); return [...st, ...st.slice(0, -1).reverse()].map((d) => { const x = D(d); if (((d % 7) + 7) % 7 === 5) x.a--; return x; }); }
  if (kind === 'drei') { const st = [...Array(n).keys()].flatMap((k) => (o.mode === 'dom' ? [0, 2, 4, 6] : [0, 2, 4]).map((x) => x + 7 * k)).concat(7 * n); const q = (d) => { const x = D(d); if (o.mode === 'dom' && d % 7 === 6) x.a--; return x; }; return [...st, ...st.slice(0, -1).reverse()].map(q); }
  if (kind === 'fuenf') { const a = []; for (let s = 0; s <= top; s++) a.push(...up([s, s + 1, s + 2, s + 3, s + 4]), ...dn([s + 3, s + 2, s + 1])); return [...a, D(top)]; }
  return [...up(seq(0, top)), ...dn(seq(top - 1, 0))];
}
const note = (p, dur, x = {}) => newEvent({ p: Array.isArray(p) ? p : [p], dur: structuredClone(dur), ...x }); const rest = (b, d = 0) => newEvent({ k: 'r', dur: { b, d } });
const LONG = { 1: { b: 4, d: 0 }, 2: { b: 2, d: 0 }, 3: { b: 2, d: 1 }, 4: { b: 1, d: 0 } };
/** Tonfolge in 4/4-Takte füllen: Notenwert, Bögen, Schlusston bis zum Taktende */
function fillBars(notes, rh, art, each = 1) {
  const [, per, dur] = RH[rh]; let l = notes.flatMap((p, i) => (i === notes.length - 1 ? [p] : Array(each).fill(p))); const cyc = l.slice(0, -1); let k = 1; while ((cyc.length * k) % per) k++; l = [...Array(k).fill(cyc).flat(), l[l.length - 1]];
  const bars = []; let bar = []; let g = null; const beatOf = (i) => Math.floor(i / per) % 4;
  l.forEach((p, i) => {
    if (i === l.length - 1) { bar.push(note(p, LONG[4 - beatOf(i)])); return; }
    if (i % per === 0) g = uid('t'); const d = structuredClone(dur); if (d.t) d.t.g = g; const e = note(p, d); const inBar = i % (4 * per); const last = i === l.length - 2;
    if (art === 'kurz') e.art = ['staccato'];
    if (art === 'bind') { if (!inBar) e.sl = 1; if (inBar === 4 * per - 1 || last) { if (e.sl) delete e.sl; else e.se = 1; } }
    if (art === 'zwei') { const c = per === 3 ? 3 : 4; const q = i % c; if (q === 0 && !last) e.sl = 1; if (q === 1) e.se = 1; else if (q > 1) e.art = ['staccato']; }
    bar.push(e); if (inBar === 4 * per - 1) { bars.push(bar); bar = []; }
  });
  if (bar.length) bars.push(bar); return bars;
}
/**
 * Tonleiter auf jeder Stufe: Achtel, dann 14 Sechzehntel eine Oktave auf und ab, im nächsten Takt eine Stufe höher. Nach dem Takt,
 * der den höchsten Ton erreicht, beginnt jeder Takt eine Stufe tiefer.
 */
function rolling(p, R, o) {
  const n = Math.min(+o.oct || 1, Math.max(...octaves(p, R, o.f, o.mode))); const top = 7 * n; let t = place(p, R, o.f, o.mode, top); if (t === null) t = stepIndex(run('leiter', p, R, { ...o, oct: 1 })[0]);
  const seq = (a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => a + Math.sign(b - a) * i); const S = { b: 16, d: 0 };
  const bar = (s) => {
    const l = [...seq(s, s + 7).map((d) => [d]), ...seq(s + 6, s).map((d) => [d, true])]; const ev = l.map(([d, down], i) => note(degree(t, d, o.f, o.mode, down), i ? S : { b: 8, d: 0 }));
    if (o.art === 'kurz') for (const e of ev) e.art = ['staccato']; if (o.art === 'bind') { ev[0].sl = 1; ev[ev.length - 1].se = 1; }
    if (o.art === 'zwei') ev.forEach((e, i) => { const q = (i + 1) % 4; if (!i) return; if (i < 3) { e[i === 1 ? 'sl' : 'se'] = 1; return; } if (q === 0) e.sl = 1; else if (q === 1) e.se = 1; else e.art = ['staccato']; }); return ev;
  };
  const bars = [...seq(0, top - 7), ...(n > 1 ? seq(top - 8, 0) : [])].map(bar); return [...bars, [note(degree(t, 0, o.f, o.mode), LONG[4])]];
}
function drums(kind) {
  const P = { s: 'C', a: 0, o: 5 }; const hit = (rh, n, f = () => ({})) => { let g; return Array.from({ length: n }, (_, i) => { const [, per, d] = RH[rh]; if (i % per === 0) g = uid('t'); const e = note(P, d, f(i)); if (e.dur.t) e.dur.t.g = g; return e; }); };
  if (kind === 'puls') return ['4', '8', 't', '16', 't', '8', '4'].map((r) => hit(r, 4 * RH[r][1])).concat([[note(P, LONG[4])]]);
  if (kind === 'akzent') return [0, 1, 2, 3, 2, 1, 0].map((a) => hit('16', 16, (i) => (i % 4 === a ? { art: ['accent'] } : {}))).concat([[note(P, LONG[4])]]);
  const off = () => [rest(8), note(P, RH[8][2])]; const on = () => [note(P, RH[4][2])]; const both = () => hit('8', 2);
  return [[on, on, on, on], [off, off, off, off], [on, off, on, off], [both, off, both, off], [off, on, off, on], [off, off, both, both], [off, off, off, off]].map((b) => b.flatMap((x) => x())).concat([[note(P, LONG[4])]]);
}
function longTones(p, R, o) {
  let l; if (o.weg === 'leiter') { const all = run('leiter', p, R, { ...o, mode: 'dur', oct: 1 }); l = all.slice(0, 8); } else { const c = Math.round(centre(p, R)); const d = o.weg === 'ab' ? -1 : 1; l = [...Array(9).keys()].map((i) => c + d * i).filter((m) => m >= R[0] && m <= R[1]).map((m) => spell(m, d < 0)); }
  return l.flatMap((q) => [[note(q, LONG[4], { hp: '<', tie: true })], [note(q, LONG[2], { hp: '>' }), newEvent({ k: 'r', dur: { b: 2, d: 0 }, hpe: true })]]);
}
/** Mögliche Naturtonpaare, die auf allen sieben Griffen im Umfang liegen */
export function partials(p, R) { const b = BRASS[baseId(p)] - (p.tr || 0); return ['2-3', '3-4', '4-5', '5-6', '3-4-5', '4-5-6', '6-8'].filter((t) => { const x = t.split('-').map(Number); return b + PART[x[0]] - 6 >= Math.min(R[0], p.range[0] - (p.tr || 0) + 5) - 2 && b + PART[x[x.length - 1]] <= R[1]; }); }
function harmonicsRow(p, R, o) {
  const b = BRASS[baseId(p)] - (p.tr || 0); const have = partials(p, R); const x = (have.includes(o.teil) ? o.teil : have[0] || '3-4').split('-').map(Number); const pat = x.length > 2 ? [x[0], x[1], x[2], x[1]] : [x[0], x[1], x[0], x[1]]; const zug = baseId(p) === 'posaune';
  return GRIFF.flatMap((g, i) => { const n = (k) => spell(b + PART[k] - i, true); const l = pat.map((k, j) => note(n(k), LONG[1], j ? {} : { sl: 1, text: zug ? `${i + 1}. Zug` : g })); return [l, [note(n(x[0]), LONG[2], { se: 1 }), rest(2)]]; });
}
function registers(p, R, o) {
  const [lo, hi, semi, st] = REG[baseId(p)]; const top = p.range[1] - (p.tr || 0); const l = []; for (let i = 14; i < 50 && l.length < 8; i++) { const q = degree(i, 0, o.f, 'dur'); const m = writtenMidi(q); if (m < lo || m > hi || m + semi > top) continue; const h = fromStepIndex(stepIndex(q) + st); h.a = 0; h.a = m + semi - writtenMidi(h); if (Math.abs(h.a) < 2) l.push([q, h]); }
  return l.flatMap(([q, h]) => [[note(q, LONG[2], { sl: 1 }), note(h, LONG[2], { se: 1 })], [note(q, LONG[2]), rest(2)]]);
}
/** Name und Untertitel einer Übung mit diesen Einstellungen */
export function titleOf(kind, o) {
  const K = KINDS[kind]; const has = (k) => K.opts.some((x) => x.startsWith(k)); const sub = [];
  if (has('weg') && o.weg !== 'leiter') return [K.name, WEG[o.weg]]; if (has('teil')) sub.push(o.teil.split('-').map((x) => x + '.').join(', ').replace(/, (\d\.)$/, ' und $1') + ' Naturton');
  if (has('mode') && ['moll', 'harm', 'mel'].includes(o.mode) && ['leiter', 'roll', 'tri'].includes(kind)) sub.push(MODES[o.mode].slice(5)); if (has('oct')) sub.push(o.oct === 'ganz' ? 'ganzer Umfang' : o.oct > 1 ? `${o.oct} Oktaven` : '1 Oktave'); if (has('rh')) sub.push(RH[o.rh][0]); if (has('art')) sub.push(ART[o.art]); if (has('hand') && o.hand !== 'r') sub.push(HAND[o.hand]);
  const key = !has('key') ? '' : has('mode') ? (o.mode === 'chrom' ? ` chromatisch ab ${keyLabel(o.f, 'chrom')}` : o.mode === 'dom' ? ` ${keyLabel(o.f, 'dom')}7` : ' ' + keyLabel(o.f, o.mode)) : kind === 'sept' ? ` ${keyLabel(o.f, 'dom')}7` : ' ' + keyLabel(o.f);
  return [K.name + key, sub.join(', ')];
}
/** Einstellungen auf das bringen, was es bei dieser Übung und diesem Instrument gibt */
export function tidy(kind, o, p, R) {
  const x = { ...defaults(kind, p), ...o }; const O = KINDS[kind].opts; const modes = O.includes('mode') ? ['dur', 'moll', 'harm', 'mel', 'chrom'] : O.includes('mode3') ? ['dur', 'moll', 'dom'] : O.includes('mode4') ? ['dur', 'moll'] : !O.includes('mode2') ? ['dur'] : ['dur', 'moll', 'harm', 'mel']; if (!modes.includes(x.mode)) x.mode = 'dur'; x.f = FIFTHS.includes(+x.f) ? +x.f : 0; if (O.includes('oct')) { const l = octaves(p, R, x.f, x.mode === 'dom' ? 'dur' : x.mode); if (x.oct !== 'ganz' || kind !== 'leiter' || p.staves > 1) x.oct = Math.min(+x.oct || 1, l[l.length - 1]); }
  if (O.includes('rh2') && x.rh === '4') x.rh = '8'; if (O.includes('art2') && !['stoss', 'kurz'].includes(x.art)) x.art = 'stoss'; if (O.includes('teil')) { const l = partials(p, R); if (!l.includes(x.teil)) x.teil = l[0] || '3-4'; } if (!(p.staves > 1)) x.hand = 'r'; x.rh = String(x.rh); return x;
}
/** Auswahl für die Bedienung: [Schlüssel, Beschriftung, [[Wert, Name], …]] */
export function choices(kind, o, p, R) {
  const E = (m, l = Object.keys(m)) => l.map((k) => [k, m[k]]); const wind = !p.decay && !p.poly;
  return KINDS[kind].opts.map((k) => ({
    mode: () => ['mode', 'Art', E(MODES, ['dur', 'moll', 'harm', 'mel', 'chrom'])], mode2: () => ['mode', 'Art', E(MODES, ['dur', 'moll', 'harm', 'mel'])], mode4: () => ['mode', 'Art', [['dur', 'Dur'], ['moll', 'Moll']]], mode3: () => ['mode', 'Art', [['dur', 'Dur'], ['moll', 'Moll'], ['dom', 'mit kleiner Septime']]],
    key: () => (kind === 'lang' && o.weg !== 'leiter' ? null : ['f', kind === 'leiter' && o.mode === 'chrom' ? 'Grundton' : 'Tonart', keysOf(o.mode)]),
    oct: () => ['oct', 'Umfang', [...octaves(p, R, o.f, o.mode === 'dom' ? 'dur' : o.mode).map((n) => [n, n > 1 ? `${n} Oktaven` : '1 Oktave']), ...(kind === 'leiter' && !(p.staves > 1) ? [['ganz', 'Mein Umfang']] : [])]],
    rh: () => ['rh', 'Notenwerte', ['4', '8', 't', '16'].map((r) => [r, RH[r][0]])], rh2: () => ['rh', 'Notenwerte', ['8', 't', '16'].map((r) => [r, RH[r][0]])],
    art: () => ['art', 'Artikulation', [['bind', 'gebunden'], ['stoss', wind ? 'gestoßen' : 'einzeln'], ['kurz', 'staccato'], ['zwei', '2 gebunden, 2 kurz']]], art2: () => ['art', 'Artikulation', [['stoss', wind ? 'gestoßen' : 'einzeln'], ['kurz', 'staccato']]],
    hand: () => (p.staves > 1 ? ['hand', 'Hände', [['r', 'rechts'], ['l', 'links'], ['b', 'beide']]] : null), weg: () => ['weg', 'Töne', Object.entries(WEG)], teil: () => ['teil', 'Naturtöne', partials(p, R).map((t) => [t, t.replaceAll('-', ' – ')])],
  }[k]())).filter((x) => x && x[2].length > 1);
}
/** Partitur einer Übung. p: Instrumentenprofil, R: Tonumfang notiert */
export function build(kind, opts, p, R = rangeOf(p)) {
  const o = tidy(kind, opts, p, R); const [title, subtitle] = titleOf(kind, o); const two = p.staves > 1; let bars; let key = o.f; let left = null;
  const rh = { tri: 't', drei3: 't', drei4: '16', vierer: '16' }[kind] || o.rh; const make = (q, range) => (kind === 'roll' ? rolling(q, range, o) : fillBars(run(kind, q, range, o), rh, o.art, kind === 'artik' ? RH[o.rh][1] : 1));
  const line = (range) => make({ ...p, test: null }, range);
  if (p.pitched === false) { bars = drums(kind); key = 0; } else if (kind === 'lang') { bars = longTones(p, R, o); if (o.weg !== 'leiter') key = 0; } else if (kind === 'natur') { bars = harmonicsRow(p, R, o); key = 0; } else if (kind === 'register') bars = registers(p, R, o);
  else if (two) { const n = +o.oct || 1; const up = 12 * n + (kind === 'fuenf' ? 7 : 0) + 11 + (kind === 'verm' ? 1 : 0); bars = line([59, 59 + up]); left = line([59 - 12 * n, 59 - 12 * n + up]); } else bars = make(p, R);
  if (o.mode === 'chrom' && kind === 'leiter') key = 0;
  const measures = bars.map((_, i) => ({ id: uid('m'), ...(i ? {} : { time: { b: 4, bt: 4 } }), ...(i === bars.length - 1 ? { bar: 'final' } : {}) })); const empty = () => [newEvent({ k: 'r', full: true, dur: { b: 1, d: 0 } })];
  const m = bars.map((ev, i) => ({ ...(i ? {} : { key }), v: two ? [{ st: 0, ev: o.hand === 'l' ? empty() : ev }, { st: 1, ev: o.hand === 'r' ? empty() : left[i] }] : [{ st: 0, ev }] }));
  const s = { schema: SCHEMA, id: uid('s'), title, subtitle, composer: '', none: { subtitle: true, composer: true }, parts: [{ id: uid('p'), name: p.name, inst: p.id, tr: p.tr || 0, staves: two ? 2 : 1, clefs: structuredClone(two ? p.clefs : [p.clef]), m }], measures }; renumber(s); return s;
}
/** Bis 0.37.0 hatte „Tonleiter auf jeder Stufe“ oben einen Takt nur aus Sechzehnteln. Solche Blätter bekommen die neuen Noten, alles andere am Blatt bleibt. */
export function renew(x, p, R) {
  if (x.ue?.gen !== 'roll' || !x.score.parts[0].m.some((m) => m.v.some((v) => v.ev.length === 16))) return x;
  const s = build('roll', x.ue.o, p, R); const old = x.score.measures; const same = x.score.parts[0].m.findIndex((m) => m.v.some((v) => v.ev.length === 16)); s.id = x.score.id; s.measures.forEach((m, i) => { if (i < same) m.id = old[i].id; }); x.score = s; return x;
}
/** Kennung der Übung mit diesen Einstellungen: gleiche Einstellungen, gleiches Übungsblatt mit Tempo, Aufnahmen und Anmerkungen */
export function sheetId(kind, opts, p, R) { const o = tidy(kind, opts, p, R); const keys = KINDS[kind].opts.map((k) => (k === 'key' ? 'f' : k.replace(/\d$/, ''))); return ['ue', p.id, kind, ...keys.map((k) => o[k]), ...R].join('_').replace(/[^\w-]/g, '-'); }
export const ticksOk = (s) => s.parts[0].m.every((x) => x.v.every((v) => v.ev[0]?.full || Math.round(v.ev.reduce((a, e) => a + baseTicks(e.dur), 0)) === 4 * PPQ));
