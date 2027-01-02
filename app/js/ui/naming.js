// Angaben zum Stück: offene Angaben einzeln erfragen oder alle auf einmal bearbeiten
import { h, fill, dialog } from './dom.js'; import { voiceInput, canDictate, stopDictation } from './voice.js'; import { pieceName, composerName, missing } from '../core/naming.js'; import { renumber, lineStarts, movements, countedAt, numberAt } from '../core/model.js';
const Q = {
  title: ['Titel', 'Wie heißt das Stück?', 'z. B. Sonate Nr. 1'], subtitle: ['Untertitel', 'Gibt es einen Untertitel oder einen Satz?', 'z. B. 2. Satz, Andante'], composer: ['Komponist', 'Wer hat das Stück komponiert?', 'Vorname Nachname'],
};
const NIX = 'Keine Angabe';
const note = () => (canDictate() ? h('p.small.mut', 'Mikrofon antippen und sprechen oder tippen. Beim Diktat kann der Browser die Sprache online auswerten.') : null);
const put = (s, k, v) => { s[k] = k === 'composer' ? composerName(v) : v.trim(); if (s[k] && s.none && !(k === 'title' && s[k] === 'Ohne Titel')) delete s.none[k]; };
const skip = (s, k) => { s.none = { ...s.none, [k]: 1 }; s[k] = k === 'title' ? 'Ohne Titel' : ''; };
/** Fragt nur, was fehlt, eine Frage nach der anderen. Liefert false bei Abbruch; bisherige Antworten bleiben. */
export async function askMissing(s) {
  const open = missing(s); for (let i = 0; i < open.length; i++) {
    const k = open[i]; const [name, ask, ph] = Q[k];
    const r = await dialog(open.length > 1 ? `Frage ${i + 1} von ${open.length}` : 'Noch eine Frage', (c) => { let v = ''; const f = voiceInput({ label: name, placeholder: ph, format: k === 'composer' ? composerName : undefined, oninput: (x) => { v = x; show(); }, onenter: () => c(v.trim() ? ['ok', v] : ['none']) }); const ok = h('button.pri', { onclick: () => c(f.input.value.trim() ? ['ok', f.input.value] : ['none']) }, 'Weiter'); const pre = h('b'); const show = () => { pre.textContent = pieceName({ ...s, [k]: v.trim() || (k === 'title' ? 'Ohne Titel' : '') }); }; show(); if (!canDictate()) setTimeout(() => f.input.focus(), 60);
      return [h('label.f', { style: 'font-size:18px' }, ask, f), h('div.chips.skip', h('button.tog', { 'aria-label': `${name}: ${NIX}`, onclick: () => c(['none']) }, NIX), open.length - i > 1 ? h('button.tog', { onclick: () => c(['rest']) }, 'Alles Weitere weglassen') : null), note(), h('p.small', 'Bezeichnung: ', pre), h('div.act', i ? h('button', { onclick: () => c(['back']) }, 'Zurück') : null, ok)]; }); stopDictation();
    if (!r) return false; if (r[0] === 'back') { const b = open[i - 1]; s[b] = ''; if (s.none) delete s.none[b]; i -= 2; continue; } if (r[0] === 'rest') { for (const q of open.slice(i)) skip(s, q); return true; } if (r[0] === 'none') skip(s, k); else put(s, k, r[1]);
  } return true;
}
/** Im Fenster mit allen Feldern gesehen und leer gelassen heißt „Keine Angabe“; nur nach dem Titel wird noch einmal gefragt. */
export const leftEmpty = (s) => { for (const k of ['subtitle', 'composer']) if (!s[k]) skip(s, k); };
/** Eingabefelder für alle Angaben; `o` wird laufend beschrieben. Neben jedem Feld steht, was gilt, wenn es die Angabe nicht gibt (o.none). */
export function nameFields(o, onchange = () => {}) {
  return ['title', 'subtitle', 'composer'].map((k) => {
    const [name, , ph] = Q[k]; const off = () => !!o.none?.[k];
    const b = h('button.tog.skipit', { 'aria-label': `${name}: ${NIX}`, onclick: () => { stopDictation(); skip(o, k); f.input.value = ''; show(); onchange(); } }, NIX);
    const f = voiceInput({ label: name, value: off() ? '' : o[k] || '', placeholder: ph, format: k === 'composer' ? composerName : undefined, oninput: (v) => { if (off()) { if (!v.trim()) return; o.none = { ...o.none }; delete o.none[k]; show(); } o[k] = v; onchange(); } });
    const show = () => { b.classList.toggle('on', off()); b.setAttribute('aria-pressed', String(off())); f.input.placeholder = off() ? NIX : ph; f.classList.toggle('leer', off()); }; show();
    return h('div.angabe', h('div.kopf', h('span', name), b), f);
  });
}
/** Arbeitskopie, an der sich die Zählung ausprobieren lässt, und das Übernehmen ins Stück */
export const trial = (s) => { const t = { ...s, measures: s.measures.map((m) => ({ ...m })) }; renumber(t); return t; };
export function takeCount(s, t) { s.firstNumber = t.firstNumber || 1; if (t.firstSection) s.firstSection = t.firstSection; else delete s.firstSection; s.measures.forEach((m, i) => { for (const k of ['no', 'pickup', 'irr']) if (t.measures[i][k] === undefined) delete m[k]; else m[k] = t.measures[i][k]; if (t.measures[i].mark) m.mark = t.measures[i].mark; else delete m.mark; }); renumber(s); }
/** Taktzahlen wie gedruckt: je Notenzeile ein Feld. Eine einzige Zahl genügt, der Rest rechnet sich aus. Ändert `s` unmittelbar. */
export function countFields(s, on = () => {}) {
  const starts = lineStarts(s); const sets = movements(s); const hint = h('div', { 'aria-live': 'polite' }); const M = s.measures;
  // Jede Eingabe in dasselbe Feld gilt vom Stand davor aus: „2“, „28“, „287“ und spätere Verbesserungen verschieben nichts doppelt
  let at = null; let was = null; const enter = (mi, v) => { if (at !== mi) { at = mi; was = [s.firstNumber, M.map((m) => m.no), M[0].pickup, M[0].irr]; } else { s.firstNumber = was[0]; M.forEach((m, i) => { if (was[1][i]) m.no = was[1][i]; else delete m.no; }); for (const [k, x] of [['pickup', was[2]], ['irr', was[3]]]) if (x === undefined) delete M[0][k]; else M[0][k] = x; renumber(s); } numberAt(s, mi, v); };
  const inputs = starts.map((mi, i) => h('input', { type: 'number', inputMode: 'numeric', min: 1, max: 9999, 'aria-label': starts.length > 1 ? `Zeile ${i + 1}: Taktzahl` : 'Erster Takt', onfocus: (e) => e.target.select(), oninput: (e) => { const v = Math.round(+e.target.value); if (v > 0) { enter(mi, v); show(e.target); on(); } }, onchange: (e) => { if (!(+e.target.value > 0)) enter(mi, 0); show(); on(); } }));
  const show = (skip) => { inputs.forEach((f, i) => { if (f !== skip) f.value = M[starts[i]].n || 1; }); const odd = starts.map((mi, i) => ({ i, d: mi ? M[mi].n - countedAt(s, mi) : 0 })).filter((x) => x.d); fill(hint, h('p.small', { style: 'margin:6px 0 0' }, 'Das Stück geht von ', h('b', `Takt ${M[0].n || M[1]?.n || 1} bis ${M[M.length - 1].n}`), '.'), odd.map((x) => h('p.small.note', { style: 'margin:6px 0 0' }, x.d > 0 && M[starts[x.i]].page ? `Zwischen Takt ${M[starts[x.i] - 1].n} und ${M[starts[x.i]].n} beginnt eine andere Seite, ${x.d === 1 ? 'ein Takt fehlt' : `${x.d} Takte fehlen`} dazwischen.` : `Vor Zeile ${x.i + 1} ${x.d > 0 ? `${x.d === 1 ? 'fehlt ein Takt' : `fehlen ${x.d} Takte`}` : `${x.d === -1 ? 'ist ein Takt' : `sind ${-x.d} Takte`} zu viel`}: dort ist die Erkennung ungenau. Die Taktzahlen stimmen trotzdem.`))); };
  const letter = h('input', { type: 'text', value: s.firstSection || '', maxLength: 1, placeholder: 'z. B. C', autocapitalize: 'characters', autocomplete: 'off', style: 'width:92px', oninput: (e) => { const c = e.target.value.trim(); if (/^[a-z]$/i.test(c)) s.firstSection = c.toUpperCase(); else delete s.firstSection; on(); } });
  show(); const many = starts.length > 1; return h('div.zaehlung', many ? h('p.small', { style: 'margin:2px 0 6px' }, 'Trage eine Zahl ein, wie sie am Anfang einer Zeile gedruckt ist. Eine genügt.') : null, many ? h('div.zeilen', inputs.map((f, i) => h('label.f', `Zeile ${i + 1}`, i && sets.includes(starts[i]) ? h('i', ' neuer Satz') : null, f))) : h('label.f', { style: 'width:110px' }, 'Erster Takt', inputs[0]), hint, M.some((m) => m.mark) ? null : h('label.f', { style: 'margin-top:8px' }, many ? 'Abschnitt am Anfang (freiwillig)' : 'Erster Abschnitt', letter));
}
/** Nur die Zählung ändern */
export async function editCount(s) { const t = trial(s); const r = await dialog('Taktzahlen', (c) => [countFields(t), h('div.act', h('button', { onclick: () => c(false) }, 'Abbrechen'), h('button.pri', { onclick: () => c(true) }, 'Übernehmen'))]); if (r) takeCount(s, t); return !!r; }
/** Titel, Untertitel und Komponist bearbeiten, mit Vorschau der Bezeichnung. ganz: Es gibt Übeabschnitte, also darauf hinweisen, dass hier das ganze Stück gemeint ist. Taktzahlen: editCount */
export async function editNames(s, heading = 'Name und Angaben', ganz = false) {
  const o = { title: s.title, subtitle: s.subtitle, composer: s.composer, none: s.none }; const t = s.measures; const pre = h('b'); const show = () => { pre.textContent = t ? pieceName({ ...s, ...o }) : ''; }; show();
  const r = await dialog(heading, (c) => [ganz ? h('p.small.note', { style: 'margin:0 0 8px' }, 'Gilt für das ganze Stück. Den Namen eines Übeabschnitts änderst du beim Abschnitt unter ⋯.') : null, nameFields(o, show), note(), t ? h('p.small', 'Bezeichnung: ', pre) : null, h('div.act', h('button', { onclick: () => c(false) }, 'Abbrechen'), h('button.pri', { onclick: () => c(true) }, 'Übernehmen'))]); stopDictation(); if (!r) return false; if (o.none) s.none = { ...o.none };
  for (const k of ['title', 'subtitle', 'composer']) put(s, k, o[k] || ''); if (t) leftEmpty(s); return true;
}
