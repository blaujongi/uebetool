// Stiftebene. Striche liegen getrennt vom Notentext und sind an einen Takt (id) mit Versatz verankert.
import { uid, measureHash } from '../core/model.js';
const NS = 'http://www.w3.org/2000/svg'; const mk = (n, a) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
const path = (pts) => { if (pts.length < 2) return `M${pts[0][0]} ${pts[0][1]}h.1`; let d = `M${pts[0][0]} ${pts[0][1]}`; for (let i = 1; i < pts.length - 1; i++) d += `Q${pts[i][0]} ${pts[i][1]} ${((pts[i][0] + pts[i + 1][0]) / 2).toFixed(1)} ${((pts[i][1] + pts[i + 1][1]) / 2).toFixed(1)}`; const l = pts[pts.length - 1]; return d + `L${l[0]} ${l[1]}`; };
/** Prüft, ob eine Anmerkung noch sicher zu ihrem Takt gehört. Liefert null oder den Grund. */
export function strokeIssue(s, piece, res) { const mi = piece.score.measures.findIndex((m) => m.id === s.m); if (mi < 0) return 'Der zugehörige Takt wurde gelöscht.'; if (s.hash && measureHash(piece.score, s.pi, mi) !== s.hash) return 'Der Takt wurde nach dem Schreiben geändert.'; if (s.span?.length && res) { const b = res.bars.get(mi); for (const id of s.span) { const k = piece.score.measures.findIndex((m) => m.id === id); const o = res.bars.get(k); if (b && (!o || o.sys !== b.sys)) return 'Die Anmerkung reicht über einen Zeilenumbruch.'; } } return null; }
/** Waagerechte Stelle einer Anmerkung nach der Zeit im Takt (at1, dx), bei älteren nach dem Anteil an der Taktbreite (ax) */
const place = (res, mi, b, s) => { const t = Number.isFinite(s.at1) ? s : res.gleich && older.get(s); return t ? res.xAt(mi, t.at1).x + t.dx : b.x + s.ax * b.w; };
const older = new WeakMap();
/** Ältere Anmerkungen ohne Zeitangabe für einen anderen Satz einordnen. wie(): liefert das Notenbild, in dem sie geschrieben wurden. Gespeichertes bleibt unverändert */
export function settleOld(strokes, piece, pi, wie) { const l = strokes.filter((s) => s.pi === pi && s.m && !Number.isFinite(s.at1)); if (!l.length) return; const res = wie(); for (const s of l) { const mi = piece.score.measures.findIndex((m) => m.id === s.m); const b = res.bars.get(mi); if (!b) continue; const t = res.tickAt(mi, b.x + s.ax * b.w); older.set(s, { at1: t.at, dx: t.dx }); } }
export class Ink {
  /** o: {svg, target, toLocal(e), strokes, onchange, res, piece, pi (für Notentext), state:{tool,color,w,finger,active}} */
  constructor(o) {
    Object.assign(this, o); this.g = mk('g', { class: 'ink' }); this.svg.append(this.g); this.draw();
    this.dn = (e) => this.down(e); this.ts = (e) => { if (this.busy || this.penNow) e.preventDefault(); }; this.target.addEventListener('pointerdown', this.dn); this.target.addEventListener('touchstart', this.ts, { passive: false });
  }
  off() { this.target.removeEventListener('pointerdown', this.dn); this.target.removeEventListener('touchstart', this.ts); this.g.remove(); }
  world(s) { if (!this.res) return s.pts; const mi = this.piece.score.measures.findIndex((m) => m.id === s.m); const b = this.res.bars.get(mi); if (!b) return null; const x = place(this.res, mi, b, s); const y = b.top + s.ay; return s.pts.map(([a, c, p]) => [+(x + a).toFixed(1), +(y + c).toFixed(1), p]); }
  draw() {
    this.g.replaceChildren(); this.issues = 0; for (const s of this.strokes) { if (this.res && s.pi !== this.pi) continue; const pts = this.world(s); if (!pts) { if (this.res && !this.piece.score.measures.some((m) => m.id === s.m)) this.issues++; continue; } const p = mk('path', { d: path(pts), stroke: s.c, 'stroke-width': s.w, opacity: s.k === 'marker' ? 0.38 : 1 }); p.dataset.s = s.id; this.g.append(p); const why = this.res && strokeIssue(s, this.piece, this.res); if (why) { this.issues++; const [x, y] = pts[0]; const f = mk('g', { class: 'inkflag', transform: `translate(${x - 8} ${y - 18})` }); f.append(mk('circle', { cx: 7, cy: 7, r: 8 }), Object.assign(mk('text', { x: 7, y: 11, 'text-anchor': 'middle', 'font-size': 12, 'font-family': 'system-ui' }), { textContent: '?' })); const t = mk('title', {}); t.textContent = why; f.append(t); f.addEventListener('click', (e) => { e.stopPropagation(); this.onissue?.(s, why); }); this.g.append(f); } }
  }
  down(e) {
    const st = this.state; const pen = e.pointerType === 'pen'; this.penNow = pen && (st.active || st.penAlways); if (!st.active && !(pen && st.penAlways)) return; if (!pen && e.pointerType === 'touch' && !st.finger) return; if (e.button > 0 && e.button !== 5) return; if (this.busy) return; if (e.target.closest?.('.inkflag')) return; this.busy = true; e.preventDefault(); e.stopPropagation();
    const erase = st.tool === 'erase' || e.button === 5 || (e.buttons & 32); const id = e.pointerId; const pts = []; const live = mk('path', { stroke: st.color, 'stroke-width': st.w, opacity: st.tool === 'marker' ? 0.38 : 1 }); if (!erase) this.g.append(live); try { this.target.setPointerCapture(id); } catch { /* bereits beendet */ }
    const add = (ev) => { const p = this.toLocal(ev); if (erase) return this.eraseAt(p); const l = pts[pts.length - 1]; if (!l || Math.hypot(p.x - l[0], p.y - l[1]) > 0.7 * (this.unit || 1)) pts.push([+p.x.toFixed(1), +p.y.toFixed(1), +(ev.pressure || 0.5).toFixed(2)]); }; add(e);
    const move = (ev) => { if (ev.pointerId !== id) return; ev.preventDefault(); for (const c of ev.getCoalescedEvents?.() || [ev]) add(c); if (!erase) live.setAttribute('d', path(pts)); };
    const up = (ev) => { if (ev.pointerId !== id) return; this.busy = false; this.penNow = false; for (const [k, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) this.target.removeEventListener(k, f); live.remove(); if (!erase && pts.length) { const s = this.anchor(pts, st); if (s) { this.undo = { add: s.id }; this.strokes.push(s); this.onchange(); } this.draw(); if (s && st.tool === 'pen') this.onstroke?.(s, pts); } else if (this.gone) { this.gone = false; this.onchange(); } };
    for (const [k, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) this.target.addEventListener(k, f);
  }
  anchor(pts, st) {
    const s = { id: uid('i'), k: st.tool === 'marker' ? 'marker' : 'pen', c: st.color, w: st.w, at: Date.now() }; if (!this.res) return { ...s, pts };
    const xs = pts.map((p) => p[0]); const cx = (Math.min(...xs) + Math.max(...xs)) / 2; const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length; let best = null; for (const b of this.res.bars.values()) { const dx = Math.max(b.x - cx, 0, cx - b.x - b.w); const dy = Math.max(b.y - cy, 0, cy - b.y - b.h); const d = Math.hypot(dx, dy * 1.5); if (!best || d < best.d) best = { d, b }; } if (!best) return null; const { b } = best; const t = this.res.tickAt(b.mi, cx);
    const span = [...this.res.bars.values()].filter((o) => o.sys === b.sys && o.mi !== b.mi && Math.max(...xs) > o.x + 8 && Math.min(...xs) < o.x + o.w - 8).map((o) => this.piece.score.measures[o.mi].id); return { ...s, m: this.piece.score.measures[b.mi].id, pi: this.pi, hash: measureHash(this.piece.score, this.pi, b.mi), ax: (cx - b.x) / b.w, at1: +t.at.toFixed(1), dx: +t.dx.toFixed(1), ay: +(cy - b.top).toFixed(1), pts: pts.map(([x, y, p]) => [+(x - cx).toFixed(1), +(y - cy).toFixed(1), p]), ...(span.length ? { span } : {}) };
  }
  eraseAt(p) { const r = 9 * (this.unit || 1); const i = this.strokes.findIndex((s) => (!this.res || s.pi === this.pi) && this.world(s)?.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < r)); if (i >= 0) { this.strokes.splice(i, 1); this.gone = true; this.draw(); } }
}
export const COLORS = [['#c8302b', 'Rot'], ['#1450a8', 'Blau'], ['#1b7a3f', 'Grün'], ['#1c2427', 'Schwarz'], ['#f2c200', 'Gelb']];
