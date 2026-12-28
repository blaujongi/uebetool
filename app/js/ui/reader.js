// Gemeinsame Ansicht für Notenpult und Üben: Notengröße, Scrollen oder Umblättern, Wischen mit dem Finger
import { h, seg } from './dom.js'; import { setting, saveSetting } from '../store.js';
/** Notengröße in Prozent der ursprünglichen Darstellung (Rückmeldung aus dem Praxistest: 60 %) */
export const VIEW = { size: 60, mode: 'scroll', loaded: false };
export async function loadView() { if (VIEW.loaded) return VIEW; VIEW.size = await setting('notengroesse', innerWidth < 600 ? 70 : 60); VIEW.mode = await setting('blaettern', 'scroll'); VIEW.ring = await setting('umkreis', 'rect'); VIEW.unter = await setting('unterNoten', ''); VIEW.loaded = true; return VIEW; }
export const noteScale = () => ((innerWidth < 600 ? 1 : 1.2) * VIEW.size) / 100;
const MIN = 40; const MAX = 200;
export function setSize(v) { VIEW.size = Math.max(MIN, Math.min(MAX, v)); saveSetting('notengroesse', VIEW.size); }
/** Kleiner / größer, wirkt in allen Notenansichten */
export function sizeButtons(on) { const out = h('span.small.pc', VIEW.size + ' %'); const b = (d, l, t) => h('button', { 'aria-label': t, title: t, onclick: () => { setSize(VIEW.size + d); out.textContent = VIEW.size + ' %'; on(); } }, l); return h('div.sizer', b(-10, 'A−', 'Noten kleiner'), out, b(10, 'A+', 'Noten größer')); }
export const modeChoice = (on) => seg([['scroll', 'Scrollen'], ['seiten', 'Umblättern']], VIEW.mode, (v) => { VIEW.mode = v; saveSetting('blaettern', v); on(); });

/**
 * Bewegt einen Notenbereich zeilenweise. Eine Zeile wird nie angeschnitten, wenn umgeblättert wird.
 * o: { busy():bool (es wird gerade gezeichnet), half():bool (halbseitig weiter), tap(e): Antippen mit dem Finger }
 */
export class Reader {
  constructor(scr, inner, o = {}) {
    this.scr = scr; this.inner = inner; this.o = o; this.sys = []; this.i = 0; this.off = [];
    const on = (t, f, a) => { scr.addEventListener(t, f, a); this.off.push(() => scr.removeEventListener(t, f, a)); };
    let d = null; const touches = new Set();
    on('pointerdown', (e) => { if (e.pointerType !== 'touch') return; touches.add(e.pointerId); d = touches.size > 1 || o.busy?.() ? null : { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId }; }, true);
    const end = (e) => { touches.delete(e.pointerId); if (!d || d.id !== e.pointerId) return; const s = d; d = null; if (e.type === 'pointercancel') return; const dx = e.clientX - s.x; const dy = e.clientY - s.y; if (Date.now() - s.t > 900) return; if (o.tap && Math.hypot(dx, dy) < 12) { this.swiped = Date.now(); o.tap(e); return; } if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) { this.swiped = Date.now(); this.page(dx < 0 ? 1 : -1); } else if (VIEW.mode === 'seiten' && Math.abs(dy) > 45) { this.swiped = Date.now(); this.page(dy < 0 ? 1 : -1); } };
    on('pointerup', end, true); on('pointercancel', end, true);
    let wheel = 0; on('wheel', (e) => { if (VIEW.mode !== 'seiten') return; e.preventDefault(); if (Date.now() - wheel < 260 || Math.abs(e.deltaY) < 4) return; wheel = Date.now(); this.page(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  }
  destroy() { this.off.forEach((f) => f()); }
  /** Vor dem Neuzeichnen aufrufen: merkt sich, welcher Takt oben steht */
  hold() { const s = this.sys[this.pages ? this.i : this.first()]; this.kept = s ? { p: s.p, mi: s.mi } : null; }
  /** Neue Zeilenlage in Bildschirmpixeln: [{ y, h, p (Nummer des Stücks), mi (erster Takt) }] */
  layout(sys) { const k = this.kept; this.kept = null; const at = k ? sys.findLastIndex((s) => s.p < k.p || (s.p === k.p && s.mi <= k.mi)) : VIEW.mode === 'seiten' && this.sys.length ? this.i : -1; this.sys = sys; this.apply(); if (at >= 0) this.go(at, false); else if (VIEW.mode === 'seiten') this.go(this.first(), false); }
  apply() { const p = this.pages = VIEW.mode === 'seiten'; this.scr.classList.toggle('pages', p); this.inner.style.paddingBottom = `${Math.round(this.scr.clientHeight * (p ? 1 : 0.35))}px`; if (!p) this.inner.style.clipPath = ''; }
  first() { const t = this.scr.scrollTop; const i = this.sys.findIndex((s) => s.y >= t - 6); return i < 0 ? Math.max(0, this.sys.length - 1) : i; }
  get cur() { return VIEW.mode === 'seiten' ? this.i : this.first(); }
  /** Letzte Zeile, die vollständig sichtbar ist, wenn Zeile i oben steht */
  last(i) { const top = this.top(i); let k = i; while (k + 1 < this.sys.length && this.sys[k + 1].y + this.sys[k + 1].h <= top + this.scr.clientHeight + 2) k++; return k; }
  top(i) { return i ? this.sys[i].y : 0; }
  go(i, smooth = true) {
    if (!this.sys.length) return; i = Math.max(0, Math.min(this.sys.length - 1, i)); const turned = i !== this.i; this.i = i; const top = this.top(i);
    if (VIEW.mode === 'seiten') { const last = this.last(i); const e = { ...this.sys[last] }; const H = this.inner.offsetHeight; if (last === i && this.sys[i + 1]) e.h = H; // nur eine Zeile passt: die nächste bleibt angeschnitten als Vorschau stehen
      this.inner.style.clipPath = `inset(${Math.max(0, top - 1)}px 0 ${Math.max(0, H - e.y - e.h - 1)}px 0)`; this.scr.scrollTo({ top, behavior: 'instant' }); if (turned && smooth) this.inner.animate?.([{ opacity: 0.25 }, { opacity: 1 }], 160); } else this.scr.scrollTo({ top, behavior: smooth ? 'smooth' : 'instant' });
  }
  page(d) {
    const i = this.cur; const e = this.last(i); let to; if (d > 0) { if (e >= this.sys.length - 1) return; to = this.o.half?.() ? i + Math.max(1, Math.ceil((e - i + 1) / 2)) : e + 1; } else { const want = this.o.half?.() ? i - Math.max(1, Math.ceil((e - i + 1) / 2)) : null; if (want !== null) to = want; else { to = i; while (to > 0 && this.last(to - 1) >= i - 1) to--; if (to === i) to = i - 1; } } this.go(to);
  }
  /** Höhe der ersten Zeile samt Rand, in Bildschirmpixeln */
  first1() { const s = this.sys[0]; return s ? s.y + s.h : 0; }
  /** Schlussstück einer Runde: Ab welcher Zeile passt der Rest unter die eingeblendete erste Zeile? null, wenn alles ins Bild passt, das Schlussstück noch nicht läuft oder der Platz nicht reicht */
  ahead(si) {
    const end = this.sys.length - 1; if (end < 1 || this.last(0) >= end) return null; const room = this.scr.clientHeight - this.first1(); const z = this.sys[end]; const low = z.y + z.h; let k = end + 1; while (k > 1 && low - this.sys[k - 1].y <= room + 2) k--;
    if (k > end && z.h * 0.75 <= room) k = end; return k <= end && si >= k ? { k, top: this.sys[k].y - this.first1() } : null;
  }
  round({ k, top }) { if (Math.abs(this.scr.scrollTop - top) > 2) this.scr.scrollTo({ top, behavior: 'instant' }); if (VIEW.mode === 'seiten') { this.i = k; this.inner.style.clipPath = `inset(${Math.max(0, this.sys[k].y - 1)}px 0 0 0)`; } }
  /** Hält beim Spielen die laufende Zeile und die folgenden im Bild */
  follow(si, smooth = true) {
    if (!this.sys[si]) return; const end = this.sys.length - 1;
    if (VIEW.mode === 'seiten') { const e = this.last(this.i); if (si < this.i || si > e || (si === e && e < end && e > this.i)) this.go(si, smooth); return; }
    // Beim Scrollen steht die laufende Zeile an zweiter Stelle, solange darunter noch mindestens eine ganze Zeile Platz hat
    let i = si; if (si > 0 && this.last(si - 1) > Math.min(si, end - 1)) i = si - 1; if (this.last(0) >= end) i = 0; const top = this.top(i); if (Math.abs(this.scr.scrollTop - top) > 3) this.go(i, smooth);
  }
}
export const sysOf = (res, off = 0, p = 0) => res.systems.map((s, i) => ({ p, mi: s.bars[0].mi, y: (i ? s.y : 0) * res.scale + off, h: (i ? s.h : s.y + s.h) * res.scale }));
