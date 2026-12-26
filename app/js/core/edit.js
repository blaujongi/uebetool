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
/** Teilt eine Note in eine Triole gleicher Töne (allgemein n in m); bei einer vorhandenen Triole bleibt nur die erste Note mit der ganzen Dauer */
export function makeTuplet(s, id, n = 3, m = 2) {
  const f = findEvent(s, id); const { ev, voice, ei, mi, pi } = f; const L = barLen(s, pi, mi);
  if (ev.dur.t) { const g = ev.dur.t.g; const idx = voice.ev.map((e, i) => (e.dur.t?.g === g ? i : -1)).filter((i) => i >= 0); const span = idx.reduce((a, i) => a + eventTicks(voice.ev[i], L), 0); const keep = voice.ev[idx[0]]; delete keep.dur.t; const rest = span - baseTicks(keep.dur); voice.ev.splice(idx[0], idx.length, keep, ...(rest > 1 ? rests(Math.round(rest)) : [])); return null; }
  const span = Math.round(eventTicks(ev, L)); const small = { b: ev.dur.b * 2, d: 0 }; const err = ev.dur.d || ev.dur.b > 32 ? 'Triolen lassen sich aus einem Notenwert ohne Punkt bilden.' : null; if (err) return err; void span;
  const g = uid('t'); const mk = (e) => ({ ...e, dur: { ...small, t: { n, m, g } } }); const list = [mk(ev)]; for (let i = 1; i < n; i++) list.push(mk(newEvent({ k: ev.k, p: clone(ev.p) }))); delete list[0].full; voice.ev.splice(ei, 1, ...list); return null;
}
const tupletOf = (voice, ev) => (ev.dur.t && !ev.full ? voice.ev.filter((e) => e === ev || (ev.dur.t.g && e.dur.t?.g === ev.dur.t.g)) : []);
/** Triole auflösen: Alle Töne bleiben mit ihrem geschriebenen Wert, der Takt wird dadurch länger. */
export function ungroupTuplet(s, id) { const f = findEvent(s, id); if (!f) return; for (const e of tupletOf(f.voice, f.ev)) delete e.dur.t; }
/** Die 3 über (1) oder unter (-1) die Noten setzen */
export function placeTuplet(s, id, pos) { const f = findEvent(s, id); for (const e of tupletOf(f.voice, f.ev)) e.dur.t.pos = pos; }
/** Alle Noten und Pausen einer Stimme von a bis b, in Reihenfolge; null bei verschiedenen Stimmen */
export function rangeIds(s, a, b) {
  const A = findEvent(s, a); const B = findEvent(s, b); if (!A || !B || A.pi !== B.pi || A.vi !== B.vi) return null; const all = A.part.m.flatMap((m) => m.v[A.vi]?.ev || []); const [i, j] = [all.indexOf(A.ev), all.indexOf(B.ev)].sort((x, y) => x - y); return all.slice(i, j + 1).map((e) => e.id);
}
const NORMAL = { 3: 2, 5: 4, 6: 4, 7: 4 };
export const TUPLET = { 3: 'Triole', 5: 'Quintole', 6: 'Sextole', 7: 'Septole' };
const plain = (e) => baseTicks({ b: e.dur.b, d: e.dur.d || 0 });
/** Mögliche Gruppen für diese Noten, die naheliegende zuerst: Zahl der kleinsten Notenwerte, die zusammen hineinpassen */
export function tupletChoices(evs) {
  const e = evs.filter((x) => !x.gr && !x.full); if (e.length < 2) return []; const sum = e.reduce((a, x) => a + plain(x), 0); const k = sum / Math.min(...e.map(plain)); const third = !!ticksToDur(Math.round(sum / 3)); const out = [];
  if (k === 6) out.push(...(e.length >= 5 ? [6, 3] : [3, 6])); else if (NORMAL[k]) out.push(k); else if (third) out.push(3); if (!out.length && NORMAL[e.length]) out.push(e.length); return out;
}
/** Vorhandene Noten als Triole (oder 5er-, 6er-, 7er-Gruppe) zusammenfassen. Kein Ton geht verloren. Mit n wird die Zahl fest vorgegeben. */
export function groupTuplet(s, ids, n = 0) {
  const want = new Set(ids); const sets = [];
  s.parts.forEach((p, pi) => p.m.forEach((m, mi) => m.v.forEach((v) => { if (v.ev.some((e) => want.has(e.id))) sets.push({ pi, mi, v }); })));
  for (const { pi, mi, v } of sets) {
    const idx = v.ev.map((e, i) => (want.has(e.id) && !e.gr ? i : -1)).filter((i) => i >= 0); if (!idx.length) continue; const evs = idx.map((i) => v.ev[i]);
    if (evs.length < 2) return 'Markiere alle Noten der Triole. Sie müssen im selben Takt stehen.';
    if (evs.some((e) => e.full) || v.ev.slice(idx[0], idx[idx.length - 1] + 1).some((e) => !e.gr && !want.has(e.id))) return 'Die Noten der Triole müssen direkt aufeinander folgen.';
    for (const e of evs) ungroupTuplet(s, e.id);
    const L = barLen(s, pi, mi); const others = v.ev.filter((e) => !evs.includes(e)).reduce((a, e) => a + eventTicks(e, L), 0); const written = evs.map((e) => e.dur); const opts = [];
    const add = (durs, n) => opts.push({ durs, n, m: NORMAL[n], len: (durs.reduce((a, d) => a + baseTicks(d), 0) * NORMAL[n]) / n });
    const sum = evs.reduce((a, e) => a + plain(e), 0); const k = sum / Math.min(...evs.map(plain)); const choices = tupletChoices(evs).filter((c) => c === k || (c === 3 && ticksToDur(Math.round(sum / 3))));
    if (n && choices.includes(n)) add(written, n); else for (const k of choices) add(written, k); // auch ungleiche Werte: Viertel und Achtel unter einer 3, Achtel und vier Sechzehntel unter einer 6
    // Falsch gelesene Werte: gleich lange Noten, wenn der Takt damit aufgeht
    if (NORMAL[evs.length]) for (const b of [...new Set(written.map((d) => d.b))].sort((x, y) => written.filter((d) => d.b === y).length - written.filter((d) => d.b === x).length)) add(evs.map(() => ({ b, d: 0 })), evs.length);
    const pick = opts.find((o) => Math.abs(others + o.len - L) <= 2) || opts[0]; if (!pick) return `Aus diesen ${evs.length} Noten lässt sich keine Triole bilden. Markiere drei gleich lange Noten.`;
    const g = uid('t'); evs.forEach((e, i) => { e.dur = { ...pick.durs[i], t: { n: pick.n, m: pick.m, g } }; });
  }
  return null;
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

/* ---------- Eingekreiste Elemente ---------- */
/** Noten löschen, ohne den Takt zu verkürzen: an ihre Stelle treten Pausen */
export function notesToRests(s, ids) { for (const id of ids) { const f = findEvent(s, id); if (!f) continue; if (f.ev.gr) { removeEvent(s, id); continue; } if (f.ev.k === 'n') { stripSigns(s, [id]); dropSpans(f.ev); toggleRest(s, id); delete f.ev.keep; } } closeOpen(s); for (const p of s.parts) for (const m of p.m) for (const v of m.v) if (v.ev.length > 1 && ids.some((id) => v.ev.some((e) => e.id === id)) && v.ev.every((e) => e.k === 'r' && !e.dur.t && !e.ferm && !e.text)) { const full = timeTicks(contexts(s, p)[p.m.indexOf(m)].time); if (Math.abs(v.ev.reduce((a, e) => a + eventTicks(e, full), 0) - full) <= 2) v.ev.splice(0, v.ev.length, fullRest()); } }
const dropSpans = (ev) => { for (const k of ['sl', 'se', 'tie']) delete ev[k]; };
/** Alle Zeichen an Noten entfernen (Artikulation, Verzierung, Dynamik, Texte), Töne bleiben */
export function stripSigns(s, ids) { for (const id of ids) { const ev = findEvent(s, id)?.ev; if (ev) for (const k of ['art', 'orn', 'ferm', 'br', 'dyn', 'hp', 'hpe', 'text', 'lyr', 'ott']) delete ev[k]; } }
/** Ein einzelnes Zeichen löschen. kind und ref stammen aus der Notenzeichnung (notation.js, res.items). */
export function removeMark(s, pi, kind, ref) {
  const m = s.measures[ref]; const pm = s.parts[pi].m[ref];
  if (kind === 'title' || kind === 'subtitle' || kind === 'composer') { s[kind] = ''; return; }
  if (['tempo', 'segno', 'coda', 'toCoda', 'fine', 'volta', 'rs', 're', 'bar', 'time'].includes(kind)) { if (m) delete m[kind]; return; }
  if (kind === 'tup') { ungroupTuplet(s, ref); return; }
  if (kind === 'jump') { delete m.jump; delete m.jumpText; return; } if (kind === 'key' || kind === 'clef') { if (pm) delete pm[kind]; return; }
  const [a, b] = String(ref).split('|'); const f = findEvent(s, a); if (!f) return; const ev = f.ev;
  if (['dyn', 'text', 'lyr', 'tie'].includes(kind)) { delete ev[kind]; return; }
  if (kind === 'slur') { const z = findEvent(s, b)?.ev; if (ev.sl) { ev.sl--; if (!ev.sl) delete ev.sl; } if (z?.se) { z.se--; if (!z.se) delete z.se; } closeOpen(s); return; }
  const seq = s.parts[f.pi].m.flatMap((x) => x.v[f.vi]?.ev || []); const i = seq.indexOf(ev);
  if (kind === 'hp') { delete ev.hp; for (let k = i; k < seq.length; k++) { if (k > i && seq[k].hp) break; if (seq[k].hpe) { delete seq[k].hpe; break; } } return; }
  if (kind === 'ott') { const e = seq.findIndex((x) => x.id === b); for (let k = i; k <= e; k++) delete seq[k].ott; }
}
/** Trennt eine Partitur vor Takt mi. Der hintere Teil wird zurückgegeben, `s` behält den vorderen. */
export function splitScore(s, mi, title) {
  if (mi <= 0 || mi >= s.measures.length) return null; const c = s.parts.map((p) => contexts(s, p)[mi]); const n = clone(s); n.id = uid('s'); n.title = title; n.subtitle = ''; n.composer = ''; delete n.none; n.firstNumber = 1;
  n.measures.splice(0, mi); n.measures[0].time ||= clone(c[0].time); delete n.measures[0].sys; delete n.measures[0].page; if (n.measures[0].irr) { n.measures[0].pickup = true; delete n.measures[0].irr; }
  n.parts.forEach((p, i) => { p.id = uid('p'); p.m.splice(0, mi); p.m[0].key = c[i].key; p.clefs = clone(c[i].clefs); delete p.m[0].clef; }); s.measures.splice(mi); s.parts.forEach((p) => p.m.splice(mi)); renumber(s); renumber(n); closeOpen(s); closeOpen(n); return n;
}
