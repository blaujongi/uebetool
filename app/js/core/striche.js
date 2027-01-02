// Taktstriche von Hand entfernen: Gestrichelte Linien gliedern einen Takt (7/4 als 4+3), das Notenlesen hält sie oft für echte Striche.
// m.dash: Ticks ab Taktanfang, an denen eine gestrichelte Linie steht
import { PPQ, contexts, eventTicks, fullRest, measureTicks, newEvent, renumber, timeTicks, uid } from './model.js'; import { splitTicks } from './musicxml.js'; import { groupText, readGroup } from './groups.js';
const NEAR = 2; const own = (score, mi) => { const bar = timeTicks(contexts(score, score.parts[0])[mi].time); let t = 0; let full = true; for (const p of score.parts) for (const v of p.m[mi].v) { if (v.ev.some((e) => !e.full)) full = false; t = Math.max(t, v.ev.reduce((a, e) => a + (e.full ? 0 : eventTicks(e, bar)), 0)); } return { full, t: Math.round(t), bar }; };
/** Was die beiden Takte um den Strich hinter Takt mi zusammen ergeben: { a, b, bar, fits } in Ticks */
export function around(score, mi) { const A = own(score, mi); const B = own(score, mi + 1); let { t: a } = A; let { t: b } = B; if (A.full && !B.full) a = Math.max(0, A.bar - b); if (B.full && !A.full) b = Math.max(0, A.bar - a); if (A.full && B.full) a = b = 0; return { a, b, bar: A.bar, whole: A.full && B.full, fits: Math.abs(a + b - A.bar) <= NEAR && a > NEAR && b > NEAR && !(A.full || B.full) }; }
/** Striche, die einen Takt der geltenden Taktart zerschneiden: beide Nachbartakte sind zu kurz und gehen zusammen genau auf */
export function falseBars(score) {
  const C = contexts(score, score.parts[0]); const out = []; for (let i = 0; i < score.measures.length - 1; i++) { const [m, n] = [score.measures[i], score.measures[i + 1]]; if (m.pickup || m.irr || n.irr || m.re || n.rs || m.bar || n.time || n.mark || n.page || n.teil || C[i].time.b < 5) continue; if (around(score, i).fits) out.push(i++); } return out;
}
/**
 * Wie falseBars, aber eine Länge darf ungenau gelesen sein (ein Punkt zu viel). Nur wenn die Teilung zu schon gestrichelten Linien derselben Taktart passt, etwa 4+3
 */
export function nearBars(score) {
  const C = contexts(score, score.parts[0]); const M = score.measures; const D = new Map(); M.forEach((m, i) => { if (m.dash?.length === 1) { const k = `${C[i].time.b}/${C[i].time.bt}|${m.dash[0]}`; D.set(k, (D.get(k) || 0) + 1); } }); const sure = new Set(falseBars(score)); const out = [];
  for (let i = 0; i < M.length - 1; i++) { const [m, n] = [M[i], M[i + 1]]; if (sure.has(i) || sure.has(i - 1) || sure.has(i + 1) || m.pickup || m.irr || n.irr || m.re || n.rs || m.bar || m.dash || n.dash || n.time || n.mark || n.page || n.teil || C[i].time.b < 5) continue; const A = own(score, i); const B = own(score, i + 1); if (A.full || B.full) continue; const beat = (PPQ * 4) / C[i].time.bt; if ([...D].some(([k, z]) => { const [t, x] = k.split('|'); return z > 1 && t === `${C[i].time.b}/${C[i].time.bt}` && Math.abs(A.t - x) <= 0.6 * beat && Math.abs(B.t - (A.bar - x)) <= 0.6 * beat; })) out.push(i++); } return out;
}
/**
 * In den Takten a bis b (ausschließlich) sind n Takte zu viel gezählt: Welche Striche zerschneiden dort einen Takt? Liste oder null, wenn es nicht aufgeht.
 * Ungenau gelesene Längen zählen mit, wenn die Teilung zu den sicheren passt (meist 4+3). n fehlt: alle, die passen.
 */
export function halves(score, a, b, n = null) {
  const M = score.measures; const all = falseBars(score); const L = all.filter((i) => i >= a && i + 1 < b); if (L.length === n) return L; const V = new Map(); for (const i of all) { const r = around(score, i); const k = `${r.a}|${r.b}`; V.set(k, (V.get(k) || 0) + 1); } const top = [...V].sort((x, y) => y[1] - x[1])[0]; const out = []; const C = contexts(score, score.parts[0]);
  if (top) { const [x, y] = top[0].split('|').map(Number); const beat = PPQ * 0.6; for (let i = a; i < b - 1; i++) { const q = M[i + 1]; if (q.page || q.teil || q.time || q.mark || C[i].time.b < 5) continue; const r = around(score, i); if (L.includes(i) || (!r.whole && Math.abs(own(score, i).t - x) <= beat && Math.abs(own(score, i + 1).t - y) <= beat)) out.push(i++); } } if (n === null || out.length === n) return n === null && !top ? [] : out;
  if (b - a === 2 * n && !M.slice(a + 1, b).some((m, i) => (i % 2 ? 0 : m.time || m.mark || m.page))) return Array.from({ length: n }, (_, i) => a + 2 * i); return null;
}
/** Zählzeiten der Teile, „4+3“; leer, wenn die Teile nicht auf Zählzeiten fallen */
const partsOf = (dash, time) => { const beat = (PPQ * 4) / time.bt; const P = [0, ...dash, beat * time.b]; const g = P.slice(1).map((x, i) => (x - P[i]) / beat); return g.every((x) => x > 0.9 && Math.abs(x - Math.round(x)) < 0.01) ? groupText(g.map(Math.round)) : ''; };
export const splitLabel = (score, mi) => { const { a, b, whole } = around(score, mi); const beat = (PPQ * 4) / contexts(score, score.parts[0])[mi].time.bt; const f = (x) => String(+(x / beat).toFixed(2)).replace('.', ','); return whole ? '' : `${f(a)}+${f(b)}`; };
const regroup = (score, mi) => { const m = score.measures[mi]; const { time } = contexts(score, score.parts[0])[mi]; const g = m.dash?.length ? partsOf(m.dash, time) : ''; if (g && readGroup(g, time)) m.grp = g; };
/** Warum sich der Strich hinter Takt mi nicht entfernen lässt; null, wenn es geht */
export function blocked(score, mi) {
  const [m, n] = [score.measures[mi], score.measures[mi + 1]]; if (!n) return 'Hinter dem letzten Takt steht das Ende des Stücks.'; if (m.re || n.rs) return 'Hier steht ein Wiederholungszeichen. Entferne zuerst das Zeichen, dann den Taktstrich.'; if (String(m.volta || '') !== String(n.volta || '')) return 'Hier beginnt oder endet eine Wiederholungsklammer. Entferne zuerst die Klammer.';
  for (const p of score.parts) { const c = contexts(score, p); if (c[mi].key !== c[mi + 1].key) return `Ab Takt ${n.n} gilt eine andere Tonart. Mitten im Takt geht das nicht.`; } return null;
}
const rests = (t, hid) => (t > NEAR ? splitTicks(t).map((dur) => newEvent({ k: 'r', dur, ...(hid ? { hid: true } : {}) })) : []);
/**
 * Entfernt den Strich hinter Takt mi; dash: als gestrichelte Linie behalten. Aus zwei Takten wird einer, kein Ton geht verloren.
 * Liefert { from, to, at }: Takt-Id, die wegfällt, Takt-Id, die bleibt, und der Abstand in Ticks; oder einen Fehlertext.
 */
export function joinBars(score, mi, dash = false) {
  const no = blocked(score, mi); if (no) return no; const M = score.measures; const [m, n] = [M[mi], M[mi + 1]]; const next = M[mi + 2]; const C = contexts(score, score.parts[0]); const { a, b, whole } = around(score, mi); const ta = C[mi].time; const tb = C[mi + 1].time; const move = { from: n.id, to: m.id, at: a, b, last: 0 }; for (const p of score.parts) for (const v of p.m[mi].v) { let t = 0; for (const e of v.ev) { if (t < a - NEAR) move.last = Math.max(move.last, Math.round(t)); t += e.full ? 0 : eventTicks(e, 0); } }
  for (const p of score.parts) {
    const [x, y] = [p.m[mi], p.m[mi + 1]]; const nv = Math.max(x.v.length, y.v.length); if (whole) { p.m.splice(mi + 1, 1); continue; }
    for (let i = 0; i < nv; i++) {
      const st = (x.v[i] || y.v[i]).st; const piece = (v, want) => { if (!v) return rests(want, true); const e = v.ev.filter((q) => !q.full); if (!e.length) return rests(want); const t = e.reduce((q, z) => q + eventTicks(z, 0), 0); return nv > 1 || score.parts.length > 1 ? [...e, ...rests(Math.round(want - t), true)] : e; };
      const L = piece(x.v[i], a); const R = piece(y.v[i], b); const c = y.clef?.[st]; if (c && R.length && i === y.v.findIndex((v) => v?.st === st)) R[0].clef ||= c; x.v[i] = { ...(x.v[i] || y.v[i]), st, ev: [...L, ...R] }; if (!x.v[i].ev.length) x.v[i].ev = [fullRest()];
    } p.m.splice(mi + 1, 1);
  }
  // Was am rechten Takt hing, gilt für den neuen Takt; eine neue Zeile beginnt erst danach
  for (const k of ['re', 'bar', 'jump', 'jumpText', 'toCoda', 'fine']) if (n[k] !== undefined) m[k] = n[k]; else if (k === 'bar') delete m.bar; for (const k of ['mark', 'segno', 'coda', 'tempo']) if (n[k] !== undefined && m[k] === undefined) m[k] = n[k]; if (next) for (const k of ['sys', 'page']) if (n[k]) next[k] ||= n[k];
  if (m.pickup && a + b > timeTicks(ta) - NEAR) delete m.pickup; if (a + b > timeTicks(ta) - NEAR) delete m.irr;
  // Eigene Taktart im rechten Teil: 4/4 und 3/4 werden 7/4, danach geht es mit der alten weiter
  if (n.time && !(ta.b === tb.b && ta.bt === tb.bt)) { const bt = Math.max(ta.bt, tb.bt); const beats = (a + b) / ((PPQ * 4) / bt); if (Math.abs(beats - Math.round(beats)) < 0.01) { m.time = { b: Math.round(beats), bt }; if (next && !next.time) next.time = { ...tb }; } }
  const D = [...(m.dash || []), ...(dash && !whole ? [a] : []), ...(n.dash || []).map((x) => x + a)]; if (D.length) m.dash = D; else delete m.dash; delete m.gb; delete m.grp; M.splice(mi + 1, 1); regroup(score, mi); renumber(score); return move;
}
/** Striche hinter den Takten list im ganzen Stück entfernen (bleiben gestrichelt); Übeabschnitte, Übestelle und Stiftzeichen wandern mit */
export function joinAt(piece, list) {
  const s = piece.score; const ids = s.measures.map((m) => m.id); const moves = []; for (const mi of [...list].sort((a, b) => b - a)) { const r = joinBars(s, mi, true); if (typeof r === 'string') continue; moves.push(r); for (const k of piece.ink?.score || []) { const w = r.at / (r.at + r.b || 1); if (k.m === r.from) { k.m = r.to; k.ax = w + k.ax * (1 - w); } else if (k.m === r.to) k.ax *= w; else continue; delete k.at1; k.re = 1; } }
  for (const r of [...piece.sections, piece.practice]) if (r && r.from >= 0 && r.to < ids.length) { const q = moveSpan(r, ids, s, moves); Object.assign(r, { from: q.from, to: q.to }); for (const k of ['fromAt', 'toAt']) if (q[k] === undefined) delete r[k]; else r[k] = q[k]; } return moves.length;
}
/** Aus einer Stelle mitten im Takt wieder einen Taktstrich machen. Liefert { from, to, at, back } oder einen Fehlertext */
export function splitBar(score, mi, at) {
  const M = score.measures; const m = M[mi]; const L = measureTicks(score)[mi]; if (!(at > NEAR && at < L - NEAR)) return 'An dieser Stelle lässt sich der Takt nicht teilen.'; const cuts = [];
  for (const p of score.parts) for (const v of p.m[mi].v) { let t = 0; let k = v.ev.length; for (let i = 0; i < v.ev.length; i++) { if (t >= at - NEAR) { k = i; break; } t += eventTicks(v.ev[i], L); if (!v.ev[i].full && t > at + NEAR) return 'Über diese Stelle klingt eine Note hinweg. Dort passt kein Taktstrich.'; } cuts.push(k); }
  const n = { id: uid('m') }; for (const k of ['re', 'bar', 'jump', 'jumpText', 'toCoda', 'fine']) if (m[k] !== undefined) { n[k] = m[k]; delete m[k]; } if (m.volta) n.volta = m.volta; const D = m.dash || []; const near = (x) => Math.abs(x - at) <= NEAR; const l = D.filter((x) => x < at && !near(x)); const r = D.filter((x) => x > at && !near(x)).map((x) => x - at); delete m.dash; delete m.grp; delete m.gb; if (l.length) m.dash = l; if (r.length) n.dash = r; M.splice(mi + 1, 0, n);
  let c = 0; for (const p of score.parts) p.m.splice(mi + 1, 0, { v: p.m[mi].v.map((v) => { const ev = v.ev.splice(cuts[c++]); if (v.ev.length === 1 && v.ev[0].full) v.ev = rests(at); if (!v.ev.length) v.ev = [fullRest()]; return { ...v, ev: ev.length ? ev : [fullRest()] }; }) });
  renumber(score); return { from: n.id, to: m.id, at, back: true };
}
/** Gestrichelte Linie wegnehmen, der Takt bleibt ganz */
export function dropDash(score, mi, at) { const m = score.measures[mi]; const d = (m.dash || []).filter((x) => Math.abs(x - at) > NEAR); delete m.grp; if (d.length) { m.dash = d; regroup(score, mi); } else delete m.dash; }
/**
 * Gespeicherte Stellen mitnehmen, wenn sich die Takte verschoben haben. ids: Takt-Ids vorher, moves: Ergebnisse von joinBars und splitBar der Reihe nach.
 * Fehlt ein Takt ganz, rückt der Anfang auf den nächsten und das Ende auf den vorigen.
 */
export function moveSpan(r, ids, score, moves = []) {
  const now = new Map(score.measures.map((m, i) => [m.id, i])); const spot = (i, at, end) => { let id = ids[i]; let t = at ?? null; for (const x of moves) { if (x.back) { if (id === x.to && (t ?? (end ? 1e9 : 0)) >= x.at - NEAR) { id = x.from; t = t === null ? null : t - x.at; } } else if (id === x.from) { id = x.to; t = t === null ? (end ? null : x.at) : t + x.at; } else if (id === x.to && end && t === null) t = x.last; } return [id, t]; };
  const find = (i, d) => { for (let k = i; k >= 0 && k < ids.length; k += d) if (now.has(ids[k])) return now.get(ids[k]); return null; }; const [fa, ft] = spot(r.from, r.fromAt || null, false); const [ta, tt] = spot(r.to, r.toAt ?? null, true); const from = now.get(fa) ?? find(r.from, 1) ?? Math.max(0, score.measures.length - 1); const to = Math.max(from, now.get(ta) ?? find(r.to, -1) ?? from); const out = { from, to }; if (ft > NEAR) out.fromAt = ft; if (tt !== null) out.toAt = tt; return out;
}
