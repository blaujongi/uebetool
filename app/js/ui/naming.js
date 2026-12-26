// Angaben zum Stück: offene Angaben einzeln erfragen oder alle auf einmal bearbeiten
import { h, dialog, num } from './dom.js'; import { voiceInput, canDictate, stopDictation } from './voice.js'; import { pieceName, composerName, missing } from '../core/naming.js'; import { renumber } from '../core/model.js';
const Q = {
  title: ['Titel', 'Wie heißt das Stück?', 'z. B. Sonate Nr. 1', 'Ohne Titel'], subtitle: ['Untertitel', 'Gibt es einen Untertitel oder einen Satz?', 'z. B. 2. Satz, Andante', 'Kein Untertitel'], composer: ['Komponist', 'Wer hat das Stück komponiert?', 'Vorname Nachname', 'Unbekannt'],
};
const note = () => (canDictate() ? h('p.small.mut', 'Mikrofon antippen und sprechen oder tippen. Beim Diktat kann der Browser die Sprache online auswerten.') : null);
const put = (s, k, v) => { s[k] = k === 'composer' ? composerName(v) : v.trim(); if (s[k] && s.none && !(k === 'title' && s[k] === 'Ohne Titel')) delete s.none[k]; };
const skip = (s, k) => { s.none = { ...s.none, [k]: 1 }; s[k] = k === 'title' ? 'Ohne Titel' : ''; };
/** Fragt nur, was fehlt, eine Frage nach der anderen. Liefert false bei Abbruch; bisherige Antworten bleiben. */
export async function askMissing(s) {
  const open = missing(s); for (let i = 0; i < open.length; i++) {
    const k = open[i]; const [name, ask, ph, none] = Q[k];
    const r = await dialog(open.length > 1 ? `Frage ${i + 1} von ${open.length}` : 'Noch eine Frage', (c) => { let v = ''; const f = voiceInput({ label: name, placeholder: ph, format: k === 'composer' ? composerName : undefined, oninput: (x) => { v = x; ok.disabled = !x.trim(); show(); }, onenter: () => v.trim() && c(['ok', v]) }); const ok = h('button.pri', { disabled: true, onclick: () => c(['ok', f.input.value]) }, 'Weiter'); const pre = h('b'); const show = () => { pre.textContent = pieceName({ ...s, [k]: v.trim() || (k === 'title' ? 'Ohne Titel' : '') }); }; show(); if (!canDictate()) setTimeout(() => f.input.focus(), 60);
      return [h('label.f', { style: 'font-size:18px' }, ask, f), h('div.chips.skip', h('button.tog', { onclick: () => c(['none']) }, none), open.length - i > 1 ? h('button.tog', { onclick: () => c(['rest']) }, 'Alles Weitere weglassen') : null), note(), h('p.small', 'Bezeichnung: ', pre), h('div.act', i ? h('button', { onclick: () => c(['back']) }, 'Zurück') : null, ok)]; }); stopDictation();
    if (!r) return false; if (r[0] === 'back') { const b = open[i - 1]; s[b] = ''; if (s.none) delete s.none[b]; i -= 2; continue; } if (r[0] === 'rest') { for (const q of open.slice(i)) skip(s, q); return true; } if (r[0] === 'none') skip(s, k); else put(s, k, r[1]);
  } return true;
}
/** Eingabefelder für alle Angaben; `o` wird laufend beschrieben. Neben jedem Feld steht, was gilt, wenn es die Angabe nicht gibt (o.none). */
export function nameFields(o, onchange = () => {}) {
  return ['title', 'subtitle', 'composer'].map((k) => {
    const [name, , ph, none] = Q[k]; const off = () => !!o.none?.[k];
    const b = h('button.tog.skipit', { onclick: () => { stopDictation(); const n = { ...o.none }; if (off()) { delete n[k]; o[k] = ''; } else { n[k] = 1; o[k] = k === 'title' ? none : ''; f.input.value = ''; } o.none = n; show(); onchange(); } }, none);
    const f = voiceInput({ label: name, value: off() ? '' : o[k] || '', placeholder: ph, format: k === 'composer' ? composerName : undefined, oninput: (v) => { if (off()) { if (!v.trim()) return; o.none = { ...o.none }; delete o.none[k]; show(); } o[k] = v; onchange(); } });
    const show = () => { b.classList.toggle('on', off()); b.setAttribute('aria-pressed', String(off())); f.input.placeholder = off() ? none : ph; f.classList.toggle('leer', off()); }; show();
    return h('div.angabe', h('div.kopf', h('span', name), b), f);
  });
}
/** Zählung des ganzen Stücks: Nummer des ersten Takts und Abschnitt am Anfang */
export function countFields(first, sec, on) { const letter = h('input', { type: 'text', value: sec || '', maxLength: 1, placeholder: 'z. B. C', autocapitalize: 'characters', autocomplete: 'off', style: 'width:92px', oninput: (e) => { sec = /^[a-z]$/i.test(e.target.value.trim()) ? e.target.value.trim().toUpperCase() : ''; on(first, sec); } }); const f = num('Erster Takt', first, (v) => { first = Math.max(1, Math.round(v) || 1); on(first, sec); }, { min: 1 }); return h('div.row.zaehlung', f, h('label.f', 'Erster Abschnitt', letter)); }
/** Zählung übernehmen. Mitten im Stück gibt es keinen Auftakt: Ein kurzer erster Takt zählt dann mit. */
export function setCount(s, first, sec) { s.firstNumber = first; if (sec) s.firstSection = sec; else delete s.firstSection; const m = s.measures[0]; if (first > 1 && m?.pickup) { delete m.pickup; m.irr = true; } renumber(s); }
/** Nur die Zählung ändern */
export async function editCount(s) { let first = s.firstNumber || 1; let sec = s.firstSection || ''; const r = await dialog('Taktzählung', (c) => [h('p.small', { style: 'margin:0 0 8px' }, 'So zählt das ganze Stück. Beginnt deine Seite zum Beispiel mit Takt 267, trage 267 ein.'), countFields(first, sec, (a, b) => { first = a; sec = b; }), h('div.act', h('button', { onclick: () => c(false) }, 'Abbrechen'), h('button.pri', { onclick: () => c(true) }, 'Übernehmen'))]); if (r) setCount(s, first, sec); return !!r; }
/** Alle Angaben bearbeiten; s.measures vorhanden: mit Taktnummer und Vorschau */
export async function editNames(s, heading = 'Name und Angaben') {
  const o = { title: s.title, subtitle: s.subtitle, composer: s.composer, none: s.none }; let first = s.firstNumber || 1; let sec = s.firstSection || ''; const pre = h('b'); const full = () => { if (!s.measures) return ''; const t = { ...s, ...o, firstNumber: first, measures: s.measures.map((m) => ({ ...m })) }; renumber(t); return pieceName(t); }; const show = () => { pre.textContent = full(); }; show();
  const r = await dialog(heading, (c) => [nameFields(o, show), s.measures ? countFields(first, sec, (a, b) => { first = a; sec = b; show(); }) : null, note(), s.measures ? h('p.small', 'Bezeichnung: ', pre) : null, h('div.act', h('button', { onclick: () => c(false) }, 'Abbrechen'), h('button.pri', { onclick: () => c(true) }, 'Übernehmen'))]); stopDictation(); if (!r) return false; if (o.none) s.none = { ...o.none };
  for (const k of ['title', 'subtitle', 'composer']) put(s, k, o[k] || ''); if (s.measures) setCount(s, first, sec); return true;
}
