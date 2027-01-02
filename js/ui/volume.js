// Gesamtlautstärke: ein Regler für das ganze Übetool, überall gleich und dauerhaft gespeichert
import { h, icon, slider, dialog } from './dom.js'; import { saveSetting } from '../store.js'; import { A, audio, setMaster, loadHits, hit } from '../audio/engine.js';
let last = 100; let timer = 0;
export function setLevel(v) { if (v > 0) last = v; setMaster(v); clearTimeout(timer); timer = setTimeout(() => saveSetting('laut', v), 300); dispatchEvent(new CustomEvent('laut', { detail: v })); }
/** Ruft f sofort und bei jeder Änderung auf, solange el auf der Seite ist (oder bis zum Aufruf der Rückgabe) */
export function onLevel(f, el) { let was = false; const off = () => removeEventListener('laut', on); const on = () => { if (el) { if (!el.isConnected && was) return off(); was ||= el.isConnected; } f(A.level); }; addEventListener('laut', on); on(); return off; }
const face = (b, v) => { b.replaceChildren(icon(v ? 'sound' : 'mute')); b.classList.toggle('off', !v); };
/** Regler mit Lautsprecher; Tippen auf den Lautsprecher schaltet stumm und wieder an */
export function volumeRow() {
  const s = slider('Lautstärke', A.level, setLevel, { step: 5, fmt: (v) => (v ? v + ' %' : 'stumm') }); const b = h('button.ghost.spk', { onclick: () => setLevel(A.level ? 0 : last) }); const e = h('div.vol', b, s);
  onLevel((v) => { s.set(v); face(b, v); b.setAttribute('aria-label', v ? 'Stumm schalten' : 'Ton wieder einschalten'); }, e); return e;
}
export function volumeDialog() {
  const test = async () => { await audio(); await loadHits(); const t = A.ctx.currentTime + 0.05; [0, 0.4, 0.8].forEach((d) => hit('holz', t + d, { strong: true })); };
  return dialog('Lautstärke', (c) => [volumeRow(), h('p.small.mut', 'Gilt für das ganze Übetool. Ist es bei 100 % noch zu leise, stelle auch dein Gerät lauter.'), h('div.act', h('button', { onclick: test }, icon('play'), 'Anhören'), h('button.pri', { onclick: () => c() }, 'Fertig'))]);
}
/** Lautsprecherknopf für die Kopfzeile jeder Seite */
export function volumeButton() {
  const b = h('button.volbtn', { 'aria-label': 'Lautstärke', title: 'Lautstärke', onclick: volumeDialog });
  onLevel((v) => face(b, v), b); return b;
}
