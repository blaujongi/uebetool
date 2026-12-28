// Einspielprogramme: aus Instrument, Schwerpunkt und Dauer entsteht eine Folge von Übungen mit Minuten. Nur Rechnen.
import { kindsFor, defaults } from './uebungen.js';

export const FOCUS = [['alles', 'Alles'], ['klang', 'Klang'], ['technik', 'Technik'], ['artik', 'Artikulation'], ['bindung', 'Bindung'], ['rhythmus', 'Rhythmus']];
/** Je Schwerpunkt: Übung, Einstellungen, Gewicht. „bind“ steht für Naturtöne (Blech) oder Registerwechsel (Holz). */
const PLAN = {
  alles: [['lang', {}, 3], ['bind', {}, 2], ['leiter', { rh: '8', art: 'bind' }, 2], ['drei3', { art: 'bind' }, 2], ['artik', { rh: '8', art: 'stoss' }, 1]],
  klang: [['lang', { weg: 'leiter' }, 4], ['lang', { weg: 'ab' }, 3], ['bind', {}, 2], ['leiter', { rh: '4', art: 'bind' }, 2]],
  technik: [['fuenf', { rh: '16' }, 2], ['roll', {}, 3], ['terzen', { rh: '8' }, 2], ['drei3', {}, 2], ['drei4', {}, 2]],
  artik: [['artik', { rh: '8', art: 'stoss' }, 3], ['artik', { rh: '16', art: 'kurz' }, 2], ['leiter', { rh: '8', art: 'kurz' }, 2], ['roll', { art: 'zwei' }, 2], ['tri', { art: 'stoss' }, 2]],
  bindung: [['lang', {}, 2], ['bind', {}, 3], ['bind', { teil: '4-5' }, 2], ['drei', { rh: '8', art: 'bind' }, 2], ['drei3', { art: 'bind' }, 2]],
  rhythmus: [['leiter', { rh: '4', art: 'stoss' }, 1], ['leiter', { rh: '8', art: 'stoss' }, 2], ['leiter', { rh: 't', art: 'stoss' }, 2], ['leiter', { rh: '16', art: 'stoss' }, 2], ['artik', { rh: 't', art: 'stoss' }, 1]],
  trommel: [['puls', {}, 1], ['gegen', {}, 1], ['akzent', {}, 1]],
};
/** Übungen, die erst über zwei Oktaven vollständig sind; sie nutzen den weiten Umfang */
export const NEW = ['roll', 'tri', 'drei3', 'drei4'];
const steps = (p, focus) => {
  const have = kindsFor(p); const seen = new Set(); if (p.pitched === false) focus = 'trommel';
  return PLAN[focus].map(([k, o, w]) => { const kind = k === 'bind' ? ['natur', 'register'].find((x) => have.includes(x)) : k; if (!kind || !(have.includes(kind) || (p.pitched !== false && NEW.includes(kind)))) return null; const id = kind === 'register' ? kind : kind + JSON.stringify(o); if (seen.has(id)) return null; seen.add(id); return { kind, o: { ...defaults(kind, p), oct: NEW.includes(kind) ? 2 : 1, ...o }, w }; }).filter(Boolean);
};
/** Schwerpunkte, die für dieses Instrument sinnvoll sind; Schlagzeug hat nur ein Programm */
export const focusFor = (p) => (p.pitched === false ? FOCUS.slice(0, 1) : FOCUS.filter(([k]) => k === 'alles' || (k === 'bindung' ? steps(p, k).some((x) => ['natur', 'register'].includes(x.kind)) : k === 'klang' ? steps(p, k).some((x) => x.kind === 'lang') : true)));
/** Minuten nach Gewicht verteilen: ganze Zahlen, jede Übung mindestens eine */
export function share(weights, total) {
  const n = weights.length; const sum = weights.reduce((a, b) => a + b, 0); const raw = weights.map((w) => (w / sum) * Math.max(0, total - n)); const out = raw.map((x) => 1 + Math.floor(x)); let left = Math.max(total, n) - out.reduce((a, b) => a + b, 0);
  for (const i of raw.map((x, k) => [x - Math.floor(x), k]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[1])) { if (left-- <= 0) break; out[i]++; } return out;
}
/** Programm als [{ kind, o, min }]. Reicht die Zeit nicht für jede Übung eine Minute, entfallen die letzten. */
export function program(p, focus, total) { const l = steps(p, focus).slice(0, Math.max(1, total)); const m = share(l.map((x) => x.w), total); return l.map(({ kind, o }, i) => ({ kind, o, min: m[i] })); }
