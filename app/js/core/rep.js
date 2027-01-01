// Wiederholungsstriche am Notenhals: eine Note, mehrfach angeschlagen. ev.rep = Zahl der Striche (1 bis 4); die Notenlänge bleibt unverändert.
import { baseTicks, clone, findEvent, newEvent, PPQ } from './model.js';
export const REPS = [[8, 'Achtel'], [16, 'Sechzehntel'], [32, 'Zweiunddreißigstel']];
const flags = (b) => (b >= 8 ? Math.round(Math.log2(b / 4)) : 0); const plain = (d) => baseTicks({ b: d.b, d: d.d || 0 });
/** Notenwert der einzelnen Schläge: 8, 16, 32 oder 0 ohne Striche */
export const repValue = (ev) => (ev.rep && ev.k === 'n' && !ev.gr && !ev.full ? 4 * 2 ** (flags(ev.dur.b) + ev.rep) : 0);
/** Zahl der Anschläge; 1 ohne Striche */
export const repCount = (ev) => { const v = repValue(ev); return v ? Math.max(1, Math.round(plain(ev.dur) / ((PPQ * 4) / v))) : 1; };
/** Geht dieser Notenwert glatt in die Note? */
export const canRep = (ev, v) => { if (ev.k !== 'n' || ev.gr || ev.full) return false; const k = Math.log2(v / 4) - flags(ev.dur.b); const n = plain(ev.dur) / ((PPQ * 4) / v); return k >= 1 && k <= 4 && Number.isInteger(n) && n > 1; };
/** Striche setzen (v = 8, 16, 32) oder mit 0 entfernen. Liefert true, wenn es ging */
export function setRep(ev, v) { if (!v) { delete ev.rep; return true; } if (!canRep(ev, v)) return false; ev.rep = Math.log2(v / 4) - flags(ev.dur.b); return true; }
/** Ein Ereignis als Folge seiner Anschläge, für Wiedergabe und Bewertung: [{ ev, d }] */
export function strokes(ev, d) { const n = repCount(ev); if (n < 2) return [{ ev, d }]; const out = []; let at = 0; for (let i = 0; i < n; i++) { const to = Math.round((d * (i + 1)) / n); out.push({ ev: piece(ev, i, n), d: to - at, i }); at = to; } return out; }
/** Akzent, Dynamik, Silbe, Bogenanfang stehen am ersten Anschlag, Bogenende und Haltebogen am letzten; Staccato und Tenuto gelten für alle */
function piece(ev, i, n) { const e = { ...ev }; delete e.rep; if (i) { for (const k of ['sl', 'dyn', 'hp', 'hpe', 'lyr', 'text', 'orn', 'sp']) delete e[k]; if (e.art) { e.art = e.art.filter((a) => a !== 'accent' && a !== 'marcato'); if (!e.art.length) delete e.art; } } if (i < n - 1) for (const k of ['se', 'tie', 'ferm', 'br']) delete e[k]; return e; }
/** Striche in einzelne Noten ausschreiben. Liefert die Kennungen der Noten */
export function writeOut(s, id) {
  const { ev, voice, ei } = findEvent(s, id); const n = repCount(ev); if (n < 2) return [id]; const v = repValue(ev); const t = ev.dur.t; const L = Array.from({ length: n }, (_, i) => { const e = clone(piece(ev, i, n)); if (i) { e.id = newEvent({ k: 'n', p: [] }).id; delete e.uns; delete e.bm; } e.dur = { b: v, d: 0, ...(t ? { t } : {}) }; return e; });
  voice.ev.splice(ei, 1, ...L); return L.map((e) => e.id);
}
const same = (a, b) => a.p.length === b.p.length && a.p.every((p, i) => p.s === b.p[i].s && p.o === b.p[i].o && (p.a || 0) === (b.p[i].a || 0));
/** Gleiche, gleich lange Noten hintereinander als eine Note mit Strichen schreiben. Liefert die Kennung oder null */
export function foldUp(s, ids) {
  const F = ids.map((id) => findEvent(s, id)); if (F.length < 2 || F.some((f) => !f || f.ev.k !== 'n' || f.ev.gr || f.ev.dur.t || f.ev.dur.d || f.ev.rep)) return null; const a = F[0]; const v = a.ev.dur.b; if (v < 8 || v > 32) return null;
  for (let i = 1; i < F.length; i++) { const f = F[i]; if (f.voice !== a.voice || f.ei !== a.ei + i || f.ev.dur.b !== v || !same(f.ev, a.ev) || F[i - 1].ev.tie || f.ev.sl || F[i - 1].ev.se) return null; }
  const sum = F.length * plain(a.ev.dur); let dur = null; for (const b of [1, 2, 4, 8, 16]) for (const d of [0, 1]) if (plain({ b, d }) === sum) dur = { b, d }; if (!dur) return null; const z = F[F.length - 1].ev; const e = a.ev; e.dur = dur; delete e.bm; if (!setRep(e, v)) return null; for (const k of ['se', 'tie', 'ferm', 'br']) if (z[k]) e[k] = z[k]; a.voice.ev.splice(a.ei + 1, F.length - 1); return e.id;
}
