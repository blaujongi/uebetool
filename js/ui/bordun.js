// Bordun: liegender Grundton, auch mit Quinte oder Dreiklang, zum Einspielen und beim Üben im Stück. Rein gestimmt, damit nichts schwebt.
import { h, fill, icon, seg, select, toast } from './dom.js'; import { setting, saveSetting } from '../store.js'; import { audio, loadSound, steadyTone, activeSource } from '../audio/engine.js';
export const PARTS = { ton: [1], quinte: [1, 3 / 2], dur: [1, 5 / 4, 3 / 2], moll: [1, 6 / 5, 3 / 2] };
export const ARTS = [['ton', 'Ton'], ['quinte', 'Quinte'], ['dur', 'Dur'], ['moll', 'Moll']]; const NEUTRAL = { notes: [], decay: false };
const NAMES = ['C', 'Des', 'D', 'Es', 'E', 'F', 'Ges', 'G', 'As', 'A', 'B', 'H']; let on = null;
export const bordunStop = () => { const x = on; on = null; x?.tone?.stop(); };
/** o.root: Vorschlag 0–11 notiert, o.tr: notiert → klingend, o.profile: Klangfarbe, o.mic: hört das Mikrofon mit? */
export async function bordun(o) {
  const st = { art: 'quinte', oct: 0, ...await setting('bordun', {}) }; let root = o.root ?? 0; const box = h('div.schlag.bordun'); const keep = () => saveSetting('bordun', { art: st.art, oct: st.oct });
  /** Lage: nahe am bequemen Umfang des Instruments, eine Oktave darunter */
  const midi = () => { const p = o.profile(); const mid = p?.test ? p.test.mittel[0] - 5 : 55; let m = root + (o.tr() || 0); while (m < mid - 6) m += 12; while (m > mid + 5) m -= 12; return m + 12 * st.oct; };
  const play = async () => { const x = { tone: null }; on?.tone?.stop(); on = x; draw(); try { await audio(); const p = o.profile(); const set = !p || p.pitched === false || activeSource(p) === 'synth' ? NEUTRAL : await loadSound(p); if (on !== x) return; x.tone = steadyTone(set, midi(), PARTS[st.art], 0.6); } catch (e) { if (on === x) on = null; toast(e.message, true); draw(); } };
  const draw = () => fill(box, h('div.row.nw', h('button.tog.an2' + (on ? '.on' : ''), { 'aria-pressed': String(!!on), onclick: () => { if (on) { bordunStop(); draw(); } else play(); } }, icon(on ? 'stop' : 'sound'), on ? 'Bordun aus' : 'Bordun'), (() => { const s = select('', NAMES.map((n, i) => [i, n]), root, (v) => { root = +v; if (on) play(); }); s.setAttribute('aria-label', 'Grundton des Borduns'); return s; })(), h('button', { 'aria-label': 'Bordun eine Oktave tiefer', disabled: st.oct <= -2, onclick: () => { st.oct--; keep(); if (on) play(); else draw(); } }, icon('down')), h('button', { 'aria-label': 'Bordun eine Oktave höher', disabled: st.oct >= 2, onclick: () => { st.oct++; keep(); if (on) play(); else draw(); } }, icon('up'))), seg(ARTS, st.art, (v) => { st.art = v; keep(); if (on) play(); }),
    o.mic?.() ? h('p.small.mut', 'Mit Bewertung nur über Kopfhörer, sonst hört das Mikrofon den Bordun mit.') : null);
  draw(); return Object.assign(box, { setRoot: (v) => { if (v === root) return; root = v; if (on) play(); else draw(); }, redraw: draw });
}
