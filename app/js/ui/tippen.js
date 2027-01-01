// Im Takt tippen: Der ganze Bildschirm ist die Tippfläche. Sonst gibt es hier nur Abbrechen und Übernehmen.
import { h, fill } from './dom.js'; import { addTap, tapBpm } from '../core/tippen.js';
/** o: { bpm: bisheriges Tempo, unit: 'Viertel' } → Tempo oder null */
export const tapTempo = (o) => new Promise((done) => {
  let taps = []; let bpm = null; const num = h('b', { class: 'tzahl' }); const text = h('p', { class: 'ttext', 'aria-live': 'polite' }); const ring = h('i', { class: 'tring', 'aria-hidden': 'true' }); const ok = h('button.pri', { disabled: true, onclick: () => end(bpm) }, 'Übernehmen');
  const face = () => { num.textContent = bpm ?? '–'; ok.disabled = !bpm; fill(ok, bpm ? `Tempo ${bpm} übernehmen` : 'Übernehmen'); text.textContent = !taps.length ? 'Tippe irgendwo im Takt mit' : taps.length === 1 ? 'Weiter tippen' : taps.length < 5 ? 'Noch ein paar Schläge tippen' : 'Passt das Tempo? Sonst einfach weiter tippen'; };
  const hit = (t, x, y) => { taps = addTap(taps, t); bpm = tapBpm(taps) ?? bpm; face(); if (x !== undefined) { ring.style.left = x + 'px'; ring.style.top = y + 'px'; } ring.getAnimations().forEach((a) => a.cancel()); ring.animate([{ opacity: 0.55, transform: 'translate(-50%,-50%) scale(.25)' }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1)' }], { duration: 420, easing: 'ease-out' }); };
  const area = h('div', { class: 'tflaeche', role: 'button', tabindex: '0', 'aria-label': 'Tippfläche: im Takt tippen', onpointerdown: (e) => { if (e.button) return; e.preventDefault(); hit(e.timeStamp, e.clientX, e.clientY); } }, ring, text, num, h('span', { class: 'teinheit' }, `${o.unit} pro Minute`), h('span', { class: 'talt' }, `Bisher ${o.bpm}`));
  const d = h('dialog', { class: 'tippen', 'aria-label': 'Im Takt tippen', onkeydown: (e) => { if (e.repeat || e.target.closest('button') || ![' ', 'Enter'].includes(e.key)) return; e.preventDefault(); e.stopPropagation(); hit(e.timeStamp); } }, area, h('div', { class: 'tleiste' }, h('button', { onclick: () => end(null) }, 'Abbrechen'), ok));
  const end = (v) => { if (!d.isConnected) return; d.close(); d.remove(); done(v); }; d.addEventListener('cancel', (e) => { e.preventDefault(); end(null); }); d.addEventListener('close', () => end(null)); addEventListener('hashchange', () => end(null), { once: true });
  document.body.append(d); face(); d.showModal(); area.focus();
});
