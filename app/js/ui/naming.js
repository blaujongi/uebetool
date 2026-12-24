// Angaben zum Stück: offene Angaben einzeln erfragen oder alle auf einmal bearbeiten
import { h, dialog, num } from './dom.js'; import { voiceInput, canDictate, stopDictation } from './voice.js'; import { pieceName, composerName, missing } from '../core/naming.js'; import { renumber } from '../core/model.js';
const Q = {
  title: ['Titel', 'Wie heißt das Stück?', 'z. B. Sonate Nr. 1', null], subtitle: ['Untertitel', 'Gibt es einen Untertitel oder einen Satz?', 'z. B. 2. Satz, Andante', 'Kein Untertitel'], composer: ['Komponist', 'Wer hat das Stück komponiert?', 'Vorname Nachname', 'Unbekannt'],
};
const note = () => (canDictate() ? h('p.small.mut', 'Mikrofon antippen und sprechen oder tippen. Beim Diktat kann der Browser die Sprache online auswerten.') : null);
const put = (s, k, v) => { s[k] = k === 'composer' ? composerName(v) : v.trim(); if (s[k] && s.none) delete s.none[k]; };
/** Fragt nur, was fehlt, eine Frage nach der anderen. Liefert false bei Abbruch; bisherige Antworten bleiben. */
export async function askMissing(s) {
  const open = missing(s); for (let i = 0; i < open.length; i++) {
    const k = open[i]; const [name, ask, ph, none] = Q[k];
    const r = await dialog(open.length > 1 ? `Frage ${i + 1} von ${open.length}` : 'Noch eine Frage', (c) => { let v = ''; const f = voiceInput({ label: name, placeholder: ph, format: k === 'composer' ? composerName : undefined, oninput: (x) => { v = x; ok.disabled = !x.trim(); show(); }, onenter: () => v.trim() && c(['ok', v]) }); const ok = h('button.pri', { disabled: true, onclick: () => c(['ok', f.input.value]) }, 'Weiter'); const pre = h('b'); const show = () => { pre.textContent = pieceName({ ...s, [k]: v.trim() || (k === 'title' ? 'Ohne Titel' : '') }); }; show(); if (!canDictate()) setTimeout(() => f.input.focus(), 60);
      return [h('label.f', { style: 'font-size:18px' }, ask, f), note(), h('p.small', 'Bezeichnung: ', pre), h('div.act', i ? h('button', { onclick: () => c(['back']) }, 'Zurück') : null, none ? h('button', { onclick: () => c(['none']) }, none) : h('button', { onclick: () => c(['none']) }, 'Ohne Titel'), ok)]; }); stopDictation();
    if (!r) return false; if (r[0] === 'back') { const b = open[i - 1]; s[b] = ''; if (s.none) delete s.none[b]; i -= 2; continue; } if (r[0] === 'none') { s.none = { ...s.none, [k]: 1 }; if (k === 'title') s.title = 'Ohne Titel'; } else put(s, k, r[1]);
  } return true;
}
/** Eingabefelder für alle Angaben; `o` wird laufend beschrieben */
export function nameFields(o, onchange = () => {}) { return ['title', 'subtitle', 'composer'].map((k) => h('label.f', Q[k][0], voiceInput({ label: Q[k][0], value: o[k] || '', placeholder: Q[k][2], format: k === 'composer' ? composerName : undefined, oninput: (v) => { o[k] = v; onchange(); } }))); }
/** Alle Angaben bearbeiten; s.measures vorhanden: mit Taktnummer und Vorschau */
export async function editNames(s, heading = 'Name und Angaben') {
  const o = { title: s.title, subtitle: s.subtitle, composer: s.composer }; let first = s.firstNumber || 1; const pre = h('b'); const full = () => { if (!s.measures) return ''; const t = { ...s, ...o, firstNumber: first, measures: s.measures.map((m) => ({ ...m })) }; renumber(t); return pieceName(t); }; const show = () => { pre.textContent = full(); }; show();
  const r = await dialog(heading, (c) => [nameFields(o, show), s.measures ? num('Nummer des ersten vollen Takts', first, (v) => { first = Math.max(1, Math.round(v) || 1); show(); }, { min: 1 }) : null, note(), s.measures ? h('p.small', 'Bezeichnung: ', pre) : null, h('div.act', h('button', { onclick: () => c(false) }, 'Abbrechen'), h('button.pri', { onclick: () => c(true) }, 'Übernehmen'))]); stopDictation(); if (!r) return false;
  for (const k of ['title', 'subtitle', 'composer']) put(s, k, o[k] || ''); if (s.measures && first !== (s.firstNumber || 1)) { s.firstNumber = first; renumber(s); } return true;
}
