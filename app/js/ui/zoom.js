// Noten mit zwei Fingern vergrößern und verschieben (PC: Strg und Mausrad). Ein Finger oder Stift bleibt frei zum Einkreisen und Scrollen.
import { h } from './dom.js';
const MAX = 4;
/** scr: Bereich, der scrollt, sheet: Noten darin, start(): zweiter Finger ist da, Angefangenes abbrechen. Liefert { z, reset(), off() } */
export function zoomable(scr, sheet, start = () => {}) {
  const me = { z: 1 }; const off = []; const on = (t, f, o) => { scr.addEventListener(t, f, o); off.push(() => scr.removeEventListener(t, f, o)); };
  const out = h('button.zoomaus', { hidden: true, 'aria-label': 'Ganze Seite zeigen', title: 'Ganze Seite zeigen', onclick: () => me.reset() }); const place = () => { const r = scr.getBoundingClientRect(); const p = scr.offsetParent?.getBoundingClientRect() || { top: 0, right: innerWidth }; out.style.top = `${r.top - p.top + 8}px`; out.style.right = `${p.right - r.right + 12}px`; };
  /** Auf z vergrößern; der Punkt (x, y) des Bildschirms bleibt über (fx, fy) der Noten stehen */
  const set = (z, x, y, fx, fy) => { z = Math.max(1, Math.min(MAX, z)); if (z < 1.04) z = 1; me.z = z; sheet.style.zoom = z === 1 ? '' : String(z); scr.classList.toggle('gezoomt', z > 1); out.hidden = z === 1; if (z > 1) { if (!out.isConnected) scr.after(out); out.replaceChildren(`${Math.round(z * 100)} % ✕`); place(); } const r = scr.getBoundingClientRect(); scr.scrollLeft = z === 1 ? 0 : fx * z - (x - r.left); scr.scrollTop = fy * z - (y - r.top); };
  const at = (x, y) => { const r = scr.getBoundingClientRect(); return [(x - r.left + scr.scrollLeft) / me.z, (y - r.top + scr.scrollTop) / me.z]; };
  const two = (e) => { const [a, b] = e.touches; return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) }; }; let p = null;
  on('touchstart', (e) => { if (e.touches.length !== 2) { if (e.touches.length > 2) p = null; return; } if (e.cancelable) e.preventDefault(); start(); const t = two(e); p = { d: Math.max(20, t.d), z: me.z, f: at(t.x, t.y) }; }, { capture: true, passive: false });
  on('touchmove', (e) => { if (!p || e.touches.length !== 2) return; if (e.cancelable) e.preventDefault(); e.stopPropagation(); const t = two(e); const k = t.d / p.d; set(Math.abs(k - 1) < 0.06 && !p.on ? p.z : ((p.on = 1), p.z * k), t.x, t.y, ...p.f); }, { capture: true, passive: false });
  on('touchend', (e) => { if (e.touches.length < 2) p = null; }, true); on('touchcancel', () => { p = null; }, true);
  on('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); e.stopPropagation(); set(me.z * Math.exp(-e.deltaY / 300), e.clientX, e.clientY, ...at(e.clientX, e.clientY)); }, { capture: true, passive: false });
  me.reset = () => { const r = scr.getBoundingClientRect(); const x = r.left + r.width / 2; const y = r.top + r.height / 2; set(1, x, y, ...at(x, y)); }; me.pinching = () => !!p; me.off = () => { off.forEach((f) => f()); out.remove(); sheet.style.zoom = ''; scr.classList.remove('gezoomt'); }; return me;
}
