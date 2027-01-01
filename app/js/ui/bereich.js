// Übeabschnitt erweitern statt neu anlegen, Bereich ändern, zwei Abschnitte zusammenführen
import { h, icon, dialog, toast, undoToast } from './dom.js'; import { dash, rangeName, sectionLabel } from '../core/naming.js'; import { extendable, setSpan } from '../core/bereich.js'; import { sameSpan } from '../core/stelle.js'; import { voiceInput, stopDictation } from './voice.js'; import { makeSection } from './sections.js'; import { seg } from './dom.js';
const SPAN = ['name', 'from', 'to', 'fromAt', 'toAt', 'hinweis']; const snap = (s) => Object.fromEntries(SPAN.map((k) => [k, s[k]])); const back = (s, o) => { for (const k of SPAN) if (o[k] === undefined) delete s[k]; else s[k] = o[k]; }; const at = (piece, r) => dash(rangeName(piece.score, r.from, r.to, r)); const title = (piece, s) => { const t = dash(sectionLabel(piece.score, s).main); return t; };
/** Vor dem Anlegen fragen, wenn die Auswahl an einen Abschnitt anschließt. Liefert { neu: true }, { s, span } oder null (abgebrochen) */
export async function askSpan(piece, r) {
  const L = extendable(piece, r).slice(0, 4); if (!L.length) return { neu: true };
  return (await dialog('Erweitern oder neu anlegen?', (c) => [h('p.small.mut', { style: 'margin:0 0 8px' }, `Gewählt: ${at(piece, r)}`), h('div.col', L.map((x, i) => h('button.wahlzeile.erweitern' + (i ? '' : '.pri'), { onclick: () => c(x) }, h('span', h('b', `${title(piece, x.s)} erweitern`), h('small', `wird ${at(piece, x.span)}`)))), h('button.wahlzeile', { onclick: () => c({ neu: true }) }, h('span', h('b', 'Neuer Abschnitt'), h('small', at(piece, r))))), h('p.small.mut', { style: 'margin:8px 0 0' }, 'Beim Erweitern bleiben Tempo, Übehinweis und Verlauf erhalten.'), h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'))])) || null;
}
/** Bereich setzen, mit „Rückgängig“ */
export async function changeSpan(piece, s, r, save, after = () => {}) { const old = snap(s); setSpan(piece, s, r); s.used = Date.now(); await save(); after(); undoToast(`Geändert: ${at(piece, s)}`, async () => { back(s, old); await save(); after(); }); }
/** Zum Ändern in die Noten springen */
export const openSpan = (piece, s) => { sessionStorage.setItem('abschnitt', s.id); sessionStorage.setItem('bereich', s.id); location.hash = `#/stueck/${piece.id}/ueben`; };
/** Knöpfe im Menü eines Abschnitts: mit einem angrenzenden zusammenführen */
export const mergeButtons = (piece, s, save, after, close) => extendable(piece, s).slice(0, 2).map(({ s: o, span }) => h('button', { onclick: async () => { close(); const old = snap(s); const i = piece.sections.indexOf(o); setSpan(piece, s, span); if (o.hinweis && o.hinweis !== s.hinweis) s.hinweis = [s.hinweis, o.hinweis].filter(Boolean).join(', '); piece.sections.splice(i, 1); await save(); after(); undoToast(`Zusammengeführt: ${at(piece, s)}`, async () => { back(s, old); piece.sections.splice(i, 0, o); await save(); after(); }); } }, icon('plus'), `Mit ${title(piece, o)} zusammenführen`));
/** „Als Übeabschnitt speichern“: all ganze Takte, part auf die Note genau oder null. Liefert { r, hinweis, go: 'nur' | 'los' } oder null */
export async function askKeep(piece, all, part = null, first = 'ganz') {
  let r = part && first === 'genau' ? part : all; const o = { hinweis: '' }; const old = () => piece.sections.find((x) => x.id && sameSpan(x, r)); const title = h('b.abschnittname', at(piece, r));
  const go = await dialog('Als Übeabschnitt speichern', (c) => { const f = voiceInput({ label: 'Übeschwerpunkt', value: old()?.hinweis || '', placeholder: 'z. B. Läufe sauber, Rhythmus', oninput: (v) => { o.hinweis = v.trim(); }, onenter: () => c('nur') }); o.hinweis = old()?.hinweis || '';
    return [title, part ? seg([['ganz', 'Ganze Takte'], ['genau', 'Nur die gewählten Noten']], first, (v) => { r = v === 'ganz' ? all : part; title.textContent = at(piece, r); }) : null, h('label.f', { style: 'margin-top:10px' }, 'Was willst du hier üben? (freiwillig)', f), h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'), h('button', { onclick: () => c('los') }, icon('play'), 'Speichern und üben'), h('button.pri', { onclick: () => c('nur') }, 'Speichern'))]; }); stopDictation(); return go ? { r, hinweis: o.hinweis, go } : null;
}
/** Bereich als Übeabschnitt speichern oder einen angrenzenden erweitern. Liefert den Abschnitt oder null (abgebrochen) */
export async function storeRange(piece, r, hinweis, save, after = () => {}) {
  let x = piece.sections.find((q) => q.id && sameSpan(q, r)); if (!x) { const w = await askSpan(piece, r); if (!w) return null; if (w.s) { await changeSpan(piece, w.s, w.span, async () => { if (hinweis) w.s.hinweis = hinweis; await save(); }, after); return w.s; } }
  if (!x) piece.sections.push(x = makeSection(piece.score, r)); delete x.archiv; x.used = Date.now(); if (hinweis) x.hinweis = hinweis; else delete x.hinweis; await save(); after(); toast(`Übeabschnitt gespeichert: ${at(piece, x)}`); return x;
}
