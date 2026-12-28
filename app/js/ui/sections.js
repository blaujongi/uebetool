// Mehrere Übeabschnitte auf einmal anlegen: Texteingabe mit Beispielen und sofortiger Vorschau
import { h, fill, dialog, icon, undoToast } from './dom.js'; import { parseSections, outline } from '../core/sections.js'; import { barRange, pieceName, rangeName, sectionLabel } from '../core/naming.js'; import { uid } from '../core/model.js'; import { editCount, editNames } from './naming.js';
const EXAMPLES = 'z. B. 3-13, 22-29, 18-32\nStart bis Doppelstrich, 7/8-Takt\nA bis 4. Takt in B\nZeile 3 und Takte 1-2 in Zeile 4';
const HELP = [['Takte', '3-13 · Takt 7 · ab Takt 20 · 8 Takte ab Takt 5 · letzte 4 Takte'], ['Mitten im Takt', 'Takt 4, Zählzeit 2 und bis Takt 6, Zählzeit 3 · kurz: 4:2+ bis 6:3'], ['Anfang und Ende', 'Start bis Takt 8 · Auftakt bis Takt 4 · Takt 20 bis Ende'], ['Doppelstrich', 'Start bis Doppelstrich · 1. Doppelstrich bis 2. Doppelstrich'], ['Taktart', '7/8-Takt · 3/4-Takt bis Ende'], ['Abschnitte', 'A · A bis C · A bis 4. Takt in B'], ['Zeilen und Seiten', 'Zeile 3 · 3. bis 4. Zeile · Takte 1-2 in Zeile 4 · Seite 2']];
const span = (score, r) => { const [a, b] = barRange(score, r.lo, r.hi); return a === b ? `${a}` : `${a}-${b}`; };
/** Was sich im Stück ansprechen lässt, in einem Satz */
function found(score, rows) {
  const o = outline(score, rows); const out = [`Takt ${span(score, o.all)}`]; if (o.line.length > 1) out.push(`${o.line.length} Zeilen`); if (o.page.length > 1) out.push(`${o.page.length} Seiten`); if (!o.lost && (o.sec.length > 1 || o.marks || score.firstSection)) out.push(`Abschnitte ${o.sec.filter((s) => s.name).map((s) => `${s.name} (${span(score, s)})`).join(', ')}`); if (o.sig.length > 1) out.push(`Taktarten ${o.sig.map((s) => `${s.b}/${s.bt} (${span(score, s)})`).join(', ')}`); return `Im Stück: ${out.join(' · ')}`;
}
/** Eingabefeld mit Vorschau; o.score() liefert das Stück, o.onchange erhält die gültigen Bereiche */
export function sectionInput(o) {
  const chips = h('div.row.secs', { 'aria-live': 'polite' }); const info = h('p.small.mut', { style: 'margin:0' }); let list = [];
  const show = () => { list = parseSections(area.value, o.score(), o.rows); info.textContent = found(o.score(), o.rows); fill(chips, list.map((x) => (x.error ? h('span.badge.warn', `${x.src}: ${x.error}`) : h('span.badge.ok', rangeName(o.score(), x.from, x.to, x))))); o.onchange?.(list.filter((x) => !x.error), list.some((x) => x.error)); };
  const area = h('textarea.secin', { rows: 4, placeholder: EXAMPLES, 'aria-label': 'Übeabschnitte', autocapitalize: 'off', spellcheck: false, oninput: show, value: o.value || '' }); show();
  const el = h('div.col', { style: 'gap:6px' }, area, chips, info, h('details', h('summary', 'Was kann ich eingeben?'), h('p.small', 'Mehrere Abschnitte mit Komma oder neuer Zeile trennen. Anfang und Ende zählen mit.'), h('ul.small', { style: 'margin:4px 0;padding-left:18px' }, HELP.map(([a, b]) => h('li', h('b', a + ': '), b))), h('p.small.mut', 'Zeilen und Seiten zählen wie auf dem Foto. Taktnummern gelten wie im ganzen Stück. Abschnitt A, B, C beginnt jeweils nach einem Doppelstrich, außer in den Noten stehen Buchstaben oder Ziffern, etwa „Abschnitt 34“.'))); el.refresh = show; el.input = area; return el;
}
export const makeSection = (score, { from, to, fromAt, toAt }, extra = {}) => ({ id: uid('a'), name: pieceName(score, from, to, { fromAt, toAt }), from, to, ...(fromAt ? { fromAt } : {}), ...((toAt ?? null) !== null ? { toAt } : {}), used: Date.now(), ...extra });
/** Dialog; liefert die Taktbereiche oder undefined */
export const askSections = (score, rows, oncount = () => {}) => dialog('Übeabschnitte eingeben', (c) => {
  let ok = []; const go = h('button.pri', { disabled: true, onclick: () => c(ok) }, icon('plus'), h('span', 'Anlegen')); const f = sectionInput({ score: () => score, rows, onchange: (l) => { ok = l; go.disabled = !l.length; go.lastChild.textContent = l.length > 1 ? `${l.length} Abschnitte anlegen` : 'Anlegen'; } }); setTimeout(() => f.input.focus(), 60);
  return [f, h('button', { style: 'margin-top:8px', onclick: async () => { if (await editCount(score)) { oncount(); f.refresh(); } } }, icon('list'), 'Taktzahlen ändern'), h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'), go)];
});
/** Übeabschnitt löschen, mit „Rückgängig“. save: Stück speichern, after: Ansicht neu zeichnen */
export async function dropSection(piece, s, save, after) {
  const at = piece.sections.indexOf(s); if (at < 0) return; piece.sections.splice(at, 1); await save(); after(); undoToast(`Gelöscht: ${sectionLabel(piece.score, s).main}`, async () => { piece.sections.splice(at, 0, s); await save(); after(); });
}
/** Menü zu einem Übeabschnitt (⋯ oder langes Drücken) */
export const sectionMenu = (piece, s, save, after, go) => { const l = sectionLabel(piece.score, s); return dialog(l.main, (c) => h('div.col', h('p.small.mut', { style: 'margin:0' }, l.sub), go ? h('button', { onclick: () => { c(); go(); } }, icon('play'), 'Üben') : null, h('button', { onclick: async () => { c(); s.id ||= uid('a'); await save(); (await import('./today.js')).planToday(piece, s.id); } }, icon('check'), 'Heute 10 Minuten in den Übeplan'), h('button', { onclick: async () => { c(); if (await editNames(piece.score, 'Name des Stücks')) { await save(); after(); } } }, icon('pen'), 'Name des Stücks ändern'), h('button.danger', { onclick: () => { c(); dropSection(piece, s, save, after); } }, icon('trash'), 'Abschnitt löschen'), h('div.act', h('button', { onclick: () => c() }, 'Abbrechen')))); };
