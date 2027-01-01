// Eingabefeld mit Mikrofon-Symbol. Die Tastatur geht immer, das Diktat nur, wenn der Browser es anbietet.
import { h, icon, toast } from './dom.js';
const Rec = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition; export const canDictate = () => !!(globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition); void Rec;
let active = null; const WHY = { 'not-allowed': 'Das Mikrofon ist für das Diktat nicht freigegeben. Du kannst tippen.', 'service-not-allowed': 'Der Browser erlaubt hier kein Diktat. Du kannst tippen.', network: 'Das Diktat braucht auf diesem Gerät Internet. Du kannst tippen.', 'no-speech': 'Nichts gehört. Tippe noch einmal auf das Mikrofon oder schreibe.', 'audio-capture': 'Kein Mikrofon gefunden. Du kannst tippen.', 'language-not-supported': 'Deutsch ist für das Diktat nicht verfügbar. Du kannst tippen.' };
export const stopDictation = () => { active?.abort(); active = null; };
/** ondone(texte): nach dem Diktat, mit allen Lesarten der Spracherkennung, wahrscheinlichste zuerst; start() beginnt das Diktat */
/** format: Schreibweise vereinheitlichen, beim Verlassen des Felds und nach dem Diktat */
export function voiceInput({ field = null, value = '', placeholder = '', label, oninput = () => {}, format = (x) => x, onenter, ondone }) {
  const set = (v) => { i.value = v; oninput(v); }; const i = field || h('input', { value, placeholder, 'aria-label': label, autocapitalize: 'sentences', oninput: () => oninput(i.value), onchange: () => set(format(i.value.trim())), onkeydown: (e) => { if (e.key === 'Enter' && onenter) { set(format(i.value.trim())); onenter(); } } });
  if (!canDictate()) return Object.assign(h('div.voice', i), { input: i });
  const b = h('button.mic', { 'aria-label': `${label || 'Text'} diktieren`, title: 'Diktieren', onclick: (e) => { e.preventDefault(); if (active?.b === b) { active.stop(); return; } stopDictation(); const R = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition; const r = new R(); r.lang = 'de-DE'; r.interimResults = true; r.maxAlternatives = ondone ? 5 : 1; let alts = []; r.b = b; const before = i.value; let got = '';
    r.onresult = (x) => { got = [...x.results].map((q) => q[0].transcript).join(' ').trim(); i.value = got; if (ondone && x.results.length === 1) alts = [...x.results[0]].map((q) => q.transcript.trim()); }; r.onerror = (x) => { if (x.error !== 'aborted') toast(WHY[x.error] || 'Das Diktat hat nicht geklappt. Du kannst tippen.', true); }; r.onend = () => { b.classList.remove('on'); if (active === r) active = null; if (!i.isConnected) return; set(got ? format(got.replace(/[.]$/, '').replace(/^\p{Ll}/u, (c) => c.toUpperCase())) : before); if (got) ondone?.([...new Set([got, ...alts])]); };
    active = r; b.classList.add('on'); try { r.start(); } catch { b.classList.remove('on'); active = null; } } }, icon('mic'));
  return Object.assign(h('div.voice', i, b), { input: i, start: () => b.click() });
}

/** Mikrofon neben ein vorhandenes Eingabefeld setzen. map: Gesprochenes umformen; im mehrzeiligen Feld wird eine Zeile angehängt */
export function withMic(field, label, map = (x) => x) {
  if (!canDictate()) return field; const say = (v) => { field.value = v; for (const e of ['input', 'change']) field.dispatchEvent(new Event(e, { bubbles: true })); };
  if (field.tagName !== 'TEXTAREA') return voiceInput({ field, label, format: map, oninput: say }); const ear = h('input', { hidden: true }); const v = voiceInput({ field: ear, label, format: map, oninput: (x) => { ear.value = ''; if (x) say([field.value.trim(), x].filter(Boolean).join('\n')); } }); v.prepend(field); return Object.assign(v, { input: field });
}
