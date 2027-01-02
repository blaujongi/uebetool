// Übeschwerpunkt und Tempo schnell angeben: antippen, diktieren oder tippen
import { h, fill, dialog, askBpm, noteSign } from './dom.js'; import { voiceInput, stopDictation } from './voice.js'; import { setting, saveSetting } from '../store.js'; import { FOCI, flip, setTempo, tempoOf, words } from '../core/diktat.js'; import { beatChoices, pulse } from '../core/timeline.js'; import { contexts } from '../core/model.js';
/** Eigene, zuletzt benutzte Schwerpunkte stehen vorn */
const MINE = 'schwerpunkte'; export async function remember(t) { const own = words(t).filter((w) => w.length <= 40 && !FOCI.some((f) => f.toLowerCase() === w.toLowerCase())); if (!own.length) return; const old = await setting(MINE, []); await saveSetting(MINE, [...own, ...old.filter((x) => !own.some((w) => w.toLowerCase() === x.toLowerCase()))].slice(0, 6)); }
/** Knöpfe zum Antippen (mehrere möglich) und ein freies Feld. f.input ist das Textfeld, f.set(text) setzt es. */
export function focusField({ value = '', oninput = () => {}, onenter } = {}) {
  let own = []; const chips = h('div.chips.fokus', { role: 'group', 'aria-label': 'Übeschwerpunkt wählen' }); const f = voiceInput({ label: 'Übeschwerpunkt', value, placeholder: 'z. B. Läufe sauber', oninput: (v) => { draw(); oninput(v.trim()); }, onenter, ondone: () => set([...words(vor).filter((w) => [...own, ...FOCI].some((x) => x.toLowerCase() === w.toLowerCase()) && !words(f.input.value).some((x) => x.toLowerCase() === w.toLowerCase())), ...words(f.input.value)].join(', ')) }); let vor = ''; f.querySelector('.mic')?.addEventListener('click', () => { vor = f.input.value; }, true);
  const draw = () => { const l = words(f.input.value).map((x) => x.toLowerCase()); fill(chips, [...own, ...FOCI].map((w) => { const on = l.includes(w.toLowerCase()); return h('button.tog' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': String(on), onclick: () => set(flip(f.input.value, w)) }, w); })); }; const set = (v) => { f.input.value = v; draw(); oninput(v.trim()); };
  draw(); setting(MINE, []).then((l) => { own = l; draw(); }); return Object.assign(h('div.col.fokusfeld', chips, f), { input: f.input, set });
}
/** Kurze Auswahl für ein Stück oder einen Abschnitt; gilt sofort, ohne Speichern. Liefert true, wenn sich etwas geändert hat */
export async function askFocus(o, title = 'Übeschwerpunkt') {
  const was = o.hinweis || ''; let now = was; await dialog(title, (c) => [focusField({ value: was, oninput: (v) => { now = v; }, onenter: () => c() }), h('div.act', h('button.pri', { onclick: () => c() }, 'Fertig'))]); stopDictation(); if (now === was) return false; if (now) o.hinweis = now; else delete o.hinweis; remember(now); return true;
}
const UNITS = [[1, 'Viertel'], [2, 'Halbe'], [1.5, 'punktierte Viertel'], [0.5, 'Achtel'], [3, 'punktierte Halbe']];
/** Notenwert und Zahl, auf Wunsch mit Zieltempo. o.tempo: { v, q, ziel } oder null, wird laufend beschrieben */
export function tempoField(o, ziel = false) {
  const t = { v: o.tempo?.v || '', q: o.tempo?.q || 1, ziel: o.tempo?.ziel || '' }; const list = UNITS.some(([q]) => q === t.q) ? UNITS : [[t.q, 'Schläge'], ...UNITS]; const put = () => { const ok = (x) => x >= 5 && x <= 400; o.tempo = ok(+t.v) ? { v: Math.round(+t.v), q: +t.q, ziel: ok(+t.ziel) ? Math.round(+t.ziel) : null } : null; };
  const num = (k, l) => h('input', { type: 'text', inputMode: 'numeric', maxLength: 3, autocomplete: 'off', value: t[k], 'aria-label': l, placeholder: k === 'v' ? '120' : 'Ziel', onfocus: (e) => e.target.select(), oninput: (e) => { t[k] = e.target.value.replace(/\D/g, ''); put(); } }); const unit = h('select', { 'aria-label': 'Notenwert', onchange: (e) => { t.q = +e.target.value; put(); } }, list.map(([q, n]) => h('option', { value: q, selected: q === t.q }, n))); const v = num('v', 'Tempo'); const z = ziel ? num('ziel', 'Zieltempo (freiwillig)') : null;
  const step = (d) => { const x = Math.round(+t.v) || 0; t.v = Math.min(400, Math.max(5, x ? x + d : 60)); v.value = t.v; put(); }; const knopf = (d, z, l) => (ziel ? h('button.tempostufe', { type: 'button', 'aria-label': l, onclick: () => step(d) }, z) : null);
  return Object.assign(h('div.tempofeld', unit, h('span', '='), ziel ? h('span.zusammen', knopf(-2, '−', 'Tempo 2 langsamer'), v, knopf(2, '+', 'Tempo 2 schneller')) : v, z ? h('span.zusammen', h('span.small', 'Ziel'), z) : null), { set: (x) => { t.v = x.v; if (x.q) t.q = x.q; v.value = x.v; unit.value = String(t.q); put(); } });
}
/** Tempo eines Abschnitts mit Notenwert eintippen. Liefert true, wenn gesetzt */
export async function askTempo(piece, s) {
  const time = contexts(piece.score, piece.score.parts[0])[s.from].time; const L = beatChoices(time).filter((x) => x.mode !== 'g'); const now = tempoOf(s); const q = now?.q || pulse(time).q; const cur = L.find((x) => x.q === q) || L[0]; const of = (m) => { const x = L.find((y) => y.mode === m); return { q: x.q, name: x.name, lo: Math.max(5, Math.round(20 / x.q)), hi: Math.round((x.q > 1 ? 480 : 240) / x.q) }; }; const trainer = s.set?.view === 'trainer' && s.set.program?.target;
  const r = await askBpm(trainer || now?.v || Math.round(80 / cur.q), { beats: { list: L.map((x) => [x.mode, [noteSign(x.q, x.name), ` ${x.name}`]]), now: cur.mode, of } }); if (!r) return false; setTempo(piece, s, { v: r.v, q: of(r.mode).q, ziel: trainer ? null : now?.ziel ?? null }); return true;
}
