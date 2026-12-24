// Bearbeitungen am Notentext. Alle Funktionen ändern die Partitur direkt; Rückgängig läuft über Kopien im Editor.
import { baseTicks, eventTicks, findEvent, newEvent, fullRest, timeTicks, contexts, fromStepIndex, stepIndex, keyAlter, clone, uid, addMeasures, renumber, PPQ } from './model.js';
import { splitTicks, ticksToDur } from './musicxml.js';
const barLen = (s, pi, mi) => timeTicks(contexts(s, s.parts[pi])[mi].time);
const rests = (t) => (ticksToDur(t) ? [newEvent({ k: 'r', dur: ticksToDur(t) })] : splitTicks(t).map((dur) => newEvent({ k: 'r', dur })));

export function setDuration(s, id, dur) {
  const f = findEvent(s, id); const { ev, voice, ei, mi, pi } = f; const L = barLen(s, pi, mi); const old = Math.round(eventTicks(ev, L)); const nd = { ...dur }; const want = Math.round(baseTicks(nd));
  if (ev.gr) { ev.dur = nd; return null; }
  let free = old; let j = ei + 1; const total = voice.ev.reduce((a, e) => a + eventTicks(e, L), 0); const slackBar = Math.max(0, L - total); // unvollständige Takte dürfen wachsen
  if (want > old + slackBar) { while (j < voice.ev.length && free + slackBar < want - 1) { free += Math.round(eventTicks(voice.ev[j], L)); j++; } if (free + slackBar < want - 1) return 'Die Note passt nicht mehr in den Takt. Kürze sie oder verbinde sie mit einem Haltebogen in den nächsten Takt.'; voice.ev.splice(ei + 1, j - ei - 1); }
  delete ev.full; ev.dur = nd; const left = free - want; if (left > 1) voice.ev.splice(ei + 1, 0, ...rests(left)); return null;
}
/** Drei gleiche Notenwerte als Triole in die Zeit von zweien setzen (allgemein n in m) */
export function makeTuplet(s, id, n = 3, m = 2) {
  const f = findEvent(s, id); const { ev, voice, ei, mi, pi } = f; const L = barLen(s, pi, mi);
  if (ev.dur.t) { const g = ev.dur.t.g; const idx = voice.ev.map((e, i) => (e.dur.t?.g === g ? i : -1)).filter((i) => i >= 0); const span = idx.reduce((a, i) => a + eventTicks(voice.ev[i], L), 0); const keep = voice.ev[idx[0]]; delete keep.dur.t; const rest = span - baseTicks(keep.dur); voice.ev.splice(idx[0], idx.length, keep, ...(rest > 1 ? rests(Math.round(rest)) : [])); return null; }
  const span = Math.round(eventTicks(ev, L)); const small = { b: ev.dur.b * 2, d: 0 }; const err = ev.dur.d || ev.dur.b > 32 ? 'Triolen lassen sich aus einem Notenwert ohne Punkt bilden.' : null; if (err) return err; void span;
  const g = uid('t'); const mk = (e) => ({ ...e, dur: { ...small, t: { n, m, g } } }); const list = [mk(ev)]; for (let i = 1; i < n; i++) list.push(mk(newEvent({ k: ev.k, p: clone(ev.p) }))); delete list[0].full; voice.ev.splice(ei, 1, ...list); return null;
}
export function toggleRest(s, id) { const { ev, mi, pi } = findEvent(s, id); if (ev.k === 'n') { ev.k = 'r'; ev.keep = ev.p; ev.p = []; for (const k of ['tie', 'art', 'orn', 'sl', 'se']) delete ev[k]; } else { ev.k = 'n'; if (ev.full) { delete ev.full; const L = barLen(s, pi, mi); ev.dur = ticksToDur(L) || { b: 4, d: 0 }; } const c = contexts(s, s.parts[pi])[mi]; ev.p = ev.keep || [defaultPitch(c, findEvent(s, id).voice.st)]; delete ev.keep; } delete ev.uns; }
const MID = { G: 34, F: 22, C: 28, P: 34 };
export const defaultPitch = (c, st) => { const p = fromStepIndex(MID[c.clefs[st]?.s] ?? 34); p.a = keyAlter(c.key, p.s); return p; };
export function moveStep(s, id, pk, n) { const { ev, mi, pi } = findEvent(s, id); const ks = pk === null || pk === undefined ? ev.p.map((_, i) => i) : [pk]; const key = contexts(s, s.parts[pi])[mi].key; for (const k of ks) { if (!ev.p[k]) continue; const q = fromStepIndex(stepIndex(ev.p[k]) + n); q.a = keyAlter(key, q.s); ev.p[k] = q; } delete ev.uns; }
export function setPitchStep(s, id, pk, step) { const { ev, mi, pi } = findEvent(s, id); const q = fromStepIndex(step); q.a = keyAlter(contexts(s, s.parts[pi])[mi].key, q.s); ev.p[pk ?? 0] = q; delete ev.uns; }
export function setAlter(s, id, pk, a) { const { ev } = findEvent(s, id); (pk === null || pk === undefined ? ev.p : [ev.p[pk]]).forEach((p) => { if (p) p.a = p.a === a && a !== 0 ? 0 : a; }); delete ev.uns; }
export function addChordNote(s, id, step) { const { ev, mi, pi } = findEvent(s, id); const q = fromStepIndex(step); q.a = keyAlter(contexts(s, s.parts[pi])[mi].key, q.s); if (ev.k === 'n' && !ev.p.some((p) => stepIndex(p) === step)) ev.p.push(q); }
/** Note oder Pause neben der gewählten einfügen (Takt darf dabei vorübergehend zu lang werden und wird dann markiert) */
export function insertBeside(s, id, after = true, k = 'n') { const { ev, voice, ei, mi, pi } = findEvent(s, id); const c = contexts(s, s.parts[pi])[mi]; const n = newEvent({ k, p: k === 'n' ? (ev.p.length ? clone(ev.p) : [defaultPitch(c, voice.st)]) : [], dur: ev.full ? { b: 4, d: 0 } : { b: ev.dur.b, d: ev.dur.d || 0 } }); if (ev.full) { voice.ev.splice(0, 1, n); return n.id; } voice.ev.splice(after ? ei + 1 : ei, 0, n); return n.id; }
export function removeEvent(s, id) { const { voice, ei } = findEvent(s, id); voice.ev.splice(ei, 1); if (!voice.ev.length) voice.ev.push(fullRest()); return voice.ev[Math.min(ei, voice.ev.length - 1)].id; }
export const toggleArt = (ev, a) => { const set = new Set(ev.art || []); if (set.has(a)) set.delete(a); else { if (a === 'staccato') set.delete('staccatissimo'); if (a === 'staccatissimo') set.delete('staccato'); set.add(a); } if (set.size) ev.art = [...set]; else delete ev.art; };
/** Bindebogen vom ersten bis zum letzten gewählten Ton setzen oder entfernen */
export function toggleSlur(s, a, b) { const A = findEvent(s, a).ev; const B = findEvent(s, b).ev; if (A === B) { if (A.sl) { delete A.sl; closeOpen(s); } return; } if (A.sl && B.se) { A.sl = Math.max(0, A.sl - 1); B.se = Math.max(0, B.se - 1); if (!A.sl) delete A.sl; if (!B.se) delete B.se; } else { A.sl = (A.sl || 0) + 1; B.se = (B.se || 0) + 1; } }
function closeOpen(s) { for (const p of s.parts) { const nv = Math.max(...p.m.map((m) => m.v.length)); for (let v = 0; v < nv; v++) { let o = 0; for (const m of p.m) for (const e of m.v[v]?.ev || []) { if (e.se) { const k = Math.min(o, e.se); if (k) e.se = k; else delete e.se; o -= k; } o += e.sl || 0; } } } }
export function toggleTie(s, id) { const f = findEvent(s, id); if (f.ev.tie) { delete f.ev.tie; return null; } let n = f.voice.ev[f.ei + 1]; if (!n) n = f.part.m[f.mi + 1]?.v[f.vi]?.ev[0]; const same = n?.p.some((q) => f.ev.p.some((p) => p.s === q.s && p.o === q.o && p.a === q.a)); if (!same) return 'Ein Haltebogen verbindet zwei gleiche Töne. Setze zuerst dahinter denselben Ton.'; f.ev.tie = true; return null; }
export function insertMeasures(s, at, n = 1) { addMeasures(s, n, {}, at); }
export function deleteMeasures(s, a, b) { if (b - a + 1 >= s.measures.length) return 'Mindestens ein Takt muss bleiben.'; const next = s.measures[b + 1]; const time = contexts(s, s.parts[0])[Math.min(b + 1, s.measures.length - 1)].time; if (next && !next.time && s.measures.slice(a, b + 1).some((m) => m.time)) next.time = { ...time }; for (const p of s.parts) { const c = contexts(s, p); if (next && p.m[b + 1].key === undefined && p.m.slice(a, b + 1).some((m) => m.key !== undefined)) p.m[b + 1].key = c[b + 1].key; p.m.splice(a, b - a + 1); } s.measures.splice(a, b - a + 1); renumber(s); return null; }
/** Taktart ab einem Takt ändern. Inhalte bleiben stehen; nicht passende Takte werden durch die Prüfung markiert. */
export function setTime(s, mi, t) { const c = contexts(s, s.parts[0])[mi].time; if (c.b === t.b && c.bt === t.bt && c.sym === t.sym && mi) return; s.measures[mi].time = t; }
export function splitText(v) { return v.trim(); }
export const DUR_LABEL = { 1: 'Ganze', 2: 'Halbe', 4: 'Viertel', 8: 'Achtel', 16: '16tel', 32: '32stel' }; void PPQ;
