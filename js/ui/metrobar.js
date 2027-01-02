// Läuft das Metronom weiter, während man woanders ist, steht es in einer schmalen Leiste oben
import { h, fill, icon, holdStep, snap5 } from './dom.js'; import { saveSetting } from '../store.js'; import { beatName, beatSign } from '../core/metro.js';
let metro = null; let bar = null; let raf = 0;
const close = () => { cancelAnimationFrame(raf); bar?.remove(); bar = null; metro = null; document.body.classList.remove('mitmetro'); };
/** Übernimmt ein laufendes Metronom beim Verlassen seiner Seite */
export function keepRunning(m) {
  metro = m; const { st } = m.o; const lead = () => m.o.parts()[0]; const dot = h('i'); const tempo = h('b');
  const show = (v) => { tempo.textContent = ` = ${Math.round(v)}`; };
  const step = (d, big) => { const now = Math.round(m.bpm); const v = Math.max(20, Math.min(300, big ? snap5(now, d) : now + d)); m.tempo(v); show(v); if (st.ramp?.on) return; st.bpm = v; clearTimeout(step.t); step.t = setTimeout(() => saveSetting('metronom2', st), 300); };
  m.o.onStop = close; m.o.onTempo = show; show(m.bpm);
  bar = h('div.metrobar', { role: 'group', 'aria-label': 'Metronom läuft' }, h('button.stop', { onclick: () => m.stop() }, icon('stop'), 'Stopp'), dot, h('a', { href: '#/metronom', 'aria-label': `Metronom öffnen, ${beatName(lead())} pro Minute` }, h('span', beatSign(lead())), tempo), h('button', { 'aria-label': 'Metronom langsamer', ...holdStep((big) => step(-1, big)) }, '−'), h('button', { 'aria-label': 'Metronom schneller', ...holdStep((big) => step(1, big)) }, '+'));
  document.body.prepend(bar); document.body.classList.add('mitmetro');
  let off = 0; const loop = () => { raf = requestAnimationFrame(loop); for (const x of m.pos()?.hits || []) if (!x.sub && !x.quiet) { off = performance.now() + 110; dot.className = x.lv === 3 ? 'an stark' : 'an'; } if (off && performance.now() > off) { off = 0; dot.className = ''; } }; loop();
}
/** Gibt das laufende Metronom an seine Seite zurück */
export function takeOver() { const m = metro; close(); return m?.running ? m : null; }
