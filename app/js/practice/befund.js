// „Mitspielen und prüfen“: fasst einen Durchlauf zusammen und trennt „nicht ganz genau“ von „falsch“
import { onsetTol } from './grade.js';

/** Ab diesem Anteil der erlaubten Abweichung gilt ein richtiger Ton als nicht ganz genau */
export const NEAR = { cents: 0.5, minCents: 12, onset: 0.6, minOnset: 0.035 };
/** Richtige Note, aber merklich daneben: Worte dazu, sonst leer */
export function near(n, e, r) {
  const L = []; if (n.state !== 'ok') return L; const k = r.preset === 'grosszuegig' ? 1.5 : 1; /* „Leicht“ meldet erst, was wirklich auffällt */ const { cents, on } = n.d || {};
  if (cents !== undefined && Math.abs(cents) >= Math.max(NEAR.minCents, r.cents * NEAR.cents * k)) L.push(cents > 0 ? 'etwas hoch' : 'etwas tief');
  if (r.useOnset && on !== undefined && Math.abs(on) >= Math.max(NEAR.minOnset, onsetTol(r, e.beat) * Math.min(0.85, NEAR.onset * k))) L.push(on > 0 ? 'etwas spät' : 'etwas früh');
  return L;
}
/** Gleichmäßige Verschiebung aller Einsätze (Gerät) herausrechnen; ändert die Noten an Ort und Stelle */
export function unshift(res, exp, r, bias) {
  res.notes.forEach((n, i) => { if (n.d?.on === undefined || !n.state) return; n.d.on -= bias; const why = n.why.filter((w) => !/^zu (früh|spät)$/.test(w)); if (r.useOnset && Math.abs(n.d.on) > onsetTol(r, exp[i].beat) + 0.012) why.unshift(n.d.on > 0 ? 'zu spät' : 'zu früh'); n.why = why; if (n.state !== 'unsure') n.state = why.length ? 'bad' : 'ok'; });
  return res;
}
/** Arten der Abweichung in der Reihenfolge der Anzeige */
export const KINDS = [['falsch', 'falscher Ton'], ['hoch', 'zu hoch'], ['tief', 'zu tief'], ['frueh', 'zu früh'], ['spaet', 'zu spät'], ['fehlt', 'fehlt'], ['laenge', 'zu kurz oder lang'], ['extra', 'zusätzlich'], ['fast', 'nicht ganz genau'], ['unsicher', 'nicht sicher gehört']];
const kindOf = (w) => (/falscher Ton|Oktave/.test(w) ? 'falsch' : /hoch/.test(w) ? 'hoch' : /tief/.test(w) ? 'tief' : /früh/.test(w) ? 'frueh' : /spät/.test(w) ? 'spaet' : /ausgelassen/.test(w) ? 'fehlt' : 'laenge');
/** res, exp eines Durchlaufs → { total, good, heard, kinds: {art: [Nummern der Noten]}, worst: Takt (mi) oder null } */
export function befund(res, exp, r) {
  const kinds = {}; const put = (k, i) => (kinds[k] ||= []).push(i); const bars = new Map(); const load = (i, k) => bars.set(exp[i].mi, (bars.get(exp[i].mi) || 0) + k); let total = 0; let good = 0; let heard = 0;
  res.notes.forEach((n, i) => { if (!n.state) return; total++; if (!n.miss) heard++; if (n.state === 'unsure') return put('unsicher', i); if (n.state === 'bad') { for (const k of new Set(n.why.map(kindOf))) put(k, i); return load(i, 2); } if (near(n, exp[i], r).length) { put('fast', i); load(i, 1); } else good++; });
  for (const x of res.extra) { put('extra', x.i); load(x.i, 2); }
  const worst = [...bars].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]; return { total, good, heard, kinds, worst: worst ? worst[0] : null };
}
const mid = (L) => L.sort((a, b) => a - b)[L.length >> 1];
/** Das Übetool spielte mit, und alles sitzt unmenschlich genau: Das Mikrofon hat den Lautsprecher gehört */
export function echo(res) {
  const on = res.notes.map((n) => n.d?.on).filter((x) => x !== undefined); const ct = res.notes.map((n) => n.d?.cents).filter((x) => x !== undefined); if (on.length < 4 || ct.length < 4) return false;
  const m = mid([...on]); return mid(on.map((x) => Math.abs(x - m))) < 0.02 && mid(ct.map(Math.abs)) < 3;
}
