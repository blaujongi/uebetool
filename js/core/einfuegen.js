// Neue Seiten in ein gespeichertes Stück einsortieren: Die gedruckten Taktzahlen entscheiden, ob sie davor, dazwischen oder dahinter gehören.
// Noten, Abschnitte, Anmerkungen und Aufnahmen des Stücks bleiben, nur ihre Stellen rücken mit.
import { clone, contexts, fullRest, movements, renumber, tidySlurs, uid } from './model.js'; import { appendPage } from './merge.js';
/** Erste Takte der Teile. Jedes dazufotografierte Blatt ist ein eigener Teil (m.teil); eine Seite, deren Taktzahl springt, auch. m.naht: von Hand nahtlos verbunden */
export const partStarts = (s) => s.measures.flatMap((m, i, M) => (!i || m.teil || (m.page && !m.naht && (m.n < M[i - 1].n - 4 || m.n > M[i - 1].n + 5)) ? [i] : []));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b); const starts = (M) => M.flatMap((m, i) => (!i || m.page ? [i] : []));
/** Was nach dem letzten Takt gilt, auch nach einem Schlüsselwechsel mitten darin */
const after = (s, p) => contexts({ measures: [...s.measures, {}] }, { ...p, m: [...p.m, { v: [] }] }).at(-1);
/** Zählt das Stück nur einmal durch? Beginnt es unterwegs wieder bei Takt 1, hat es mehrere Sätze, dann gehört Neues ans Ende. Kleine Rücksprünge kommen von falsch gelesenen Taktstrichen. */
export const rising = (s) => { const S = new Set(movements(s)); return s.measures.every((m, i, M) => !i || !S.has(i) || m.n > 1 || M[i - 1].n < 1); };
/** Vorhandene Takte als [[von, bis], …], getrennt an Lücken: 57–76 und 90–110 */
export function spans(s) { const out = []; if (!s.measures.length) return out; if (!rising(s)) return [[s.measures[0].n || 1, s.measures[s.measures.length - 1].n]]; for (const n of [...new Set(s.measures.map((m) => m.n))].filter(Boolean).sort((a, b) => a - b)) { const l = out[out.length - 1]; if (l && n === l[1] + 1) l[1] = n; else out.push([n, n]); } return out; }
/** Taktzahlen der neuen Seiten, die das Stück schon hat */
export function doubled(s, fresh) { if (!rising(s)) return []; const have = new Set(s.measures.map((m) => m.n)); return fresh.measures.map((m) => m.n).filter((n) => n && have.has(n)); }
/** Stelle im Stück, an die Takte von a bis b gehören. Überschneiden sie sich mit vorhandenen, kommt nur eine Seitengrenze in Frage. */
export function placeOf(s, a, b = a) { const M = s.measures; if (!rising(s)) return M.length; const mixed = M.some((m) => m.n >= a && m.n <= b); const i = M.findIndex((m, k) => m.n > a && (!mixed || !k || m.page)); return i < 0 ? M.length : i; }
/** Takte a bis b als eigenes Stück, mit allem, was dort gilt */
function cut(s, a, b) { const C = s.parts.map((p) => contexts(s, p)[a]); const out = { ...s, measures: s.measures.slice(a, b), parts: s.parts.map((p, k) => ({ ...p, clefs: clone(C[k].clefs), m: p.m.slice(a, b).map((m, i) => { if (i) return m; const x = { ...m, key: C[k].key }; delete x.clef; return x; }) })) }; out.measures[0] = { ...out.measures[0], time: clone(C[0].time) }; return out; }
function put(piece, chunk, ids, frei = null, teil = true) {
  const s = piece.score; const M = s.measures; const at = placeOf(s, chunk.measures[0].n, chunk.measures[chunk.measures.length - 1].n); const no = chunk.measures[0].n; const add = chunk.measures.length; const S = starts(M); const page = S.length === piece.pages.length ? S.filter((i) => i < at).length : piece.pages.length;
  // Bilder der Seiten: neue Nummern für alles, was dahinter kommt
  const events = (x, f) => { for (const p of x.parts) for (const m of p.m) for (const v of m.v) for (const e of v.ev) if (e.img) f(e); }; { events(s, (e) => { if (e.img[0] >= page) e.img[0] += ids.length; }); const P = {}; for (const [k, v] of Object.entries(piece.ink?.pages || {})) P[+k >= page ? +k + ids.length : k] = v; if (piece.ink) piece.ink.pages = P; piece.pages.splice(page, 0, ...ids); } events(chunk, (e) => { e.img[0] += page; });
  const tail = at < M.length ? cut(s, at, M.length) : null; const tailNo = tail?.measures[0].n; const C0 = s.parts.map((p) => contexts(s, p)[0]);
  // Vor dem ersten Takt: ein Hilfstakt vertritt den Anfang und fällt danach wieder weg
  const head = at ? { ...s, measures: M.slice(0, at), parts: s.parts.map((p) => ({ ...p, m: p.m.slice(0, at) })) } : { ...s, measures: [{ id: uid('m'), time: clone(C0[0].time) }], parts: s.parts.map((p, k) => ({ ...p, clefs: clone(C0[k].clefs), m: [{ key: C0[k].key, v: [{ st: 0, ev: [fullRest()] }] }] })) };
  appendPage(head, chunk); if (!at) { const t = cut(head, 1, head.measures.length); head.measures = t.measures; head.parts = t.parts; delete head.measures[0].page; }
  if (tail) { head.parts.forEach((p, k) => { const c = after(head, p); const q = tail.parts[k]; if (!q) { p.m.push(...tail.measures.map(() => ({ v: [{ st: 0, ev: [fullRest()] }] }))); return; } if (q.m[0].key === c.key) delete q.m[0].key; q.clefs.forEach((x, st) => { if (!same(x, c.clefs[st])) (q.m[0].clef ||= {})[st] = x; }); p.m.push(...q.m); }); const f = tail.measures[0]; if (same(f.time, after(head, head.parts[0]).time)) delete f.time; f.no = tailNo; if (!at) f.page = true; else if (!f.page) f.sys = true; head.measures.push(...tail.measures); }
  const old = M.length; s.measures = head.measures; s.parts = head.parts; if (at) { if (s.measures[at - 1].id === frei) delete s.measures[at].no; else s.measures[at].no = no; } else { s.firstNumber = no; delete s.measures[0].no; delete s.firstPage; } if (teil) { if (at) s.measures[at].teil = true; if (tail) s.measures[at + add].teil = true; } tidySlurs(s); renumber(s);
  const go = (i) => (i >= at ? i + add : i); for (const r of [...(piece.sections || []), piece.practice]) if (r && r.from >= 0) { r.from = go(r.from); if (r.to < old) r.to = go(r.to); }
  for (const r of piece.recs || []) { for (const b of r.bars || []) b.mi = go(b.mi); for (const k of ['from', 'to']) if (r[k] !== undefined && r[k] !== null) r[k] = go(r[k]); } return chunk.measures.map((m) => m.id);
}
/** fresh: gelesene Seiten mit eingetragenen Taktzahlen, ids: ihre Bilder. teil: Jede Seite bleibt ein eigener Teil, sonst geht es nahtlos weiter. Liefert die Kennungen der neuen Takte. */
export function insertPages(piece, fresh, ids, { teil = true } = {}) {
  renumber(piece.score); delete piece.score.gezaehlt; delete fresh.measures[0].pickup; renumber(fresh); const S = starts(fresh.measures); const each = S.length === ids.length; const out = []; const chunks = [];
  (each ? S : [0]).forEach((a, k) => chunks.push([a, (each && S[k + 1]) || fresh.measures.length, k]));
  const parts = chunks.map(([a, b, k]) => { const c = clone(cut(fresh, a, b)); c.parts.forEach((p) => p.m.forEach((m) => m.v.forEach((v) => v.ev.forEach((e) => { if (e.img && each) e.img[0] -= k; })))); return [c, each ? [ids[k]] : ids, a && !fresh.measures[a].no ? fresh.measures[a - 1].id : null]; }); for (const [c, l, f] of parts) out.push(...put(piece, c, l, f, teil));
  if (fresh.lost?.length) piece.score.lost = [...(piece.score.lost || []), ...fresh.lost.filter((x) => out.includes(x.m))]; return out;
}
/** Zahlen am Seitenanfang, die nur weitergezählt waren und stehen blieben, als davor Taktstriche wegfielen: Lücke = Zahl der entfernten Striche */
function stale(s) { const M = s.measures; const S = starts(M); return S.slice(1).filter((i, k) => { const gap = (M[i].no || 0) - M[i - 1].n - 1; return gap > 0 && gap === M.slice(S[k], i).reduce((a, m) => a + (m.dash?.length || 0), 0); }); }
/** Stimmt die Reihenfolge der Seiten nicht, oder steht eine veraltete Taktzahl am Seitenanfang? Liefert die Spannen nach dem Ordnen oder null */
export function disorder(s) { if (s.teileOk || !rising(s) || !s.measures.some((m, i) => i && m.page)) return null; const t = { ...s, measures: s.measures.map((m) => ({ ...m })) }; const old = stale(t); old.forEach((i) => { delete t.measures[i].no; }); renumber(t); const n = starts(t.measures).map((i) => t.measures[i].n); const turn = n.some((x, i) => i && x < n[i - 1]); return turn || old.length ? { turn, spans: spans(t) } : null; }
/** Seiten nach ihren Taktzahlen ordnen. Kein Takt geht verloren; Abschnitte, Aufnahmen, Stiftnotizen und Bilder gehen mit ihren Takten mit. */
export function orderPages(piece) {
  const s = piece.score; renumber(s); const old = stale(s); old.forEach((i) => { s.measures[i].frag = 1; delete s.measures[i].no; }); renumber(s); const S = starts(s.measures); const L = S.map((a, k) => ({ a, b: S[k + 1] ?? s.measures.length, teil: true })); return arrange(piece, L.sort((x, y) => s.measures[x.a].n - s.measures[y.a].n || x.a - y.a));
}
/** Takt a bis b nach den gedruckten Zahlen suchen; kommen sie doppelt vor, gelten zuerst die Takte in `zuerst`. Liefert [von, bis] oder null */
export function findBars(s, a, b, zuerst = []) { const M = s.measures; const w = new Set(zuerst); const F = M.flatMap((m, i) => (m.n === a ? [i] : [])); F.sort((x, y) => w.has(M[y].id) - w.has(M[x].id) || x - y); for (const i of F) { const j = M.findIndex((m, k) => k >= i && m.n === b); if (j >= 0) return [i, j]; } return null; }
/**
 * Takte neu zusammenstellen. list: [{ a, b, teil }] Ausschnitte a bis b (b ausschließlich) in neuer Reihenfolge; was fehlt, fällt weg.
 * ersatz: Takt-Id, die wegfällt → Takt-Id, die bleibt; dorthin gehen Übeabschnitte und Aufnahmen.
 */
export function arrange(piece, list, ersatz = new Map()) {
  const s = piece.score; renumber(s); const old = s.measures; const S = starts(old); const pageOf = old.map((_, i) => S.findLastIndex((x) => x <= i)); const rows = list.filter((x) => x.b > x.a).map((x) => ({ ...x, n: old[x.a].n, c: cut(s, x.a, x.b) })); const M = []; const P = s.parts.map((p, k) => ({ ...p, clefs: rows[0].c.parts[k].clefs, m: [] })); const seen = new Set();
  rows.forEach((x, r) => { const t = x.c; const f = t.measures[0]; const pg = pageOf[x.a]; if (r) { P.forEach((p, k) => { const c = after({ measures: M }, p); const q = t.parts[k]; if (q.m[0].key === c.key) delete q.m[0].key; q.clefs.forEach((y, st) => { if (!same(y, c.clefs[st])) (q.m[0].clef ||= {})[st] = y; }); }); if (same(f.time, after({ measures: M }, P[0]).time)) delete f.time; }
    const next = r && rows[r - 1].b === x.a; if (!r) { s.firstNumber = x.n; for (const k of ['no', 'page', 'teil', 'naht']) delete f[k]; if (x.a) delete s.firstPage; } else { if (seen.has(pg)) { delete f.page; f.sys = true; } else f.page = true; if (!next || (x.a && f.no) || !x.a) f.no = x.n; if (x.teil) { f.teil = true; delete f.naht; } } if (!r && f.pickup && x.n) delete f.pickup;
    for (let i = x.a; i < x.b; i++) seen.add(pageOf[i]); P.forEach((p, k) => p.m.push(...t.parts[k].m)); M.push(...t.measures); });
  s.measures = M; s.parts = P; tidySlurs(s); renumber(s);
  if (S.length <= piece.pages.length) { const order = [...seen, ...S.map((_, k) => k).filter((k) => !seen.has(k))]; const to = []; order.forEach((x, i) => { to[x] = i; }); for (const p of s.parts) for (const m of p.m) for (const v of m.v) for (const e of v.ev) if (e.img) e.img[0] = to[e.img[0]] ?? e.img[0]; piece.pages = [...order.map((k) => piece.pages[k]), ...piece.pages.slice(S.length)]; if (piece.ink) piece.ink.pages = Object.fromEntries(Object.entries(piece.ink.pages || {}).map(([k, v]) => [to[k] ?? k, v])); }
  const now = new Map(M.map((m, i) => [m.id, i])); const at = (i) => now.get(old[i]?.id) ?? now.get(ersatz.get(old[i]?.id)); const near = (i, d, end) => { for (let k = i; d > 0 ? k <= end : k >= end; k += d) { const x = at(k); if (x !== undefined) return x; } return null; };
  const last = old.length - 1; const gone = []; for (const r of [...(piece.sections || []), piece.practice, ...(piece.recs || [])]) { if (!r) continue; if (r.bars) r.bars = r.bars.flatMap((b) => { const x = at(b.mi); return x === undefined ? [] : [{ ...b, mi: x }]; }); if (r.from === undefined || r.from === null) continue; const to = Math.min(r.to ?? last, last); if (r.from === 0 && to === last) { if (r.to !== undefined) r.to = M.length - 1; continue; } let f = near(r.from, 1, to); let z = near(to, -1, r.from); if (f === null) { gone.push(r); f = z = 0; } if (z < f) [f, z] = [z, f]; r.from = f; r.to = z; }
  if (gone.length) piece.sections = piece.sections.filter((r) => !gone.includes(r)); if (piece.practice && gone.includes(piece.practice)) piece.practice.to = M.length - 1; return piece;
}
/** Teile des Stücks: [{ a, b, from, to, marks, pages, frag }], b ausschließlich */
export function partsOf(s) { const M = s.measures; const S = partStarts(s); return S.map((a, k) => { const b = S[k + 1] ?? M.length; const L = M.slice(a, b); return { a, b, from: L[0].n || L[1]?.n || 1, to: L[L.length - 1].n, marks: L.map((m) => m.mark).filter(Boolean), pages: L.filter((m, i) => !i || m.page).length, frag: !!L[0].frag }; }); }
const tune = (s, a, b) => JSON.stringify(s.parts.map((p) => p.m.slice(a, b).map((m) => m.v.map((v) => v.ev.map((e) => [e.k, e.p?.map((x) => x.s + x.a + x.o), e.dur, e.full])))));
/** Haben die „doppelten“ Takte gar keine gemeinsamen Noten? Dann ist eher eine Taktzahl falsch gelesen */
function foreign(s, A, B) { const M = s.measures; let n = 0; let same_ = 0; for (let k = A[0]; k <= A[1]; k++) { const j = M.findIndex((m, i) => i >= B[0] && i <= B[1] && m.n === M[k].n); const notes = s.parts.some((p) => [k, j].some((i) => p.m[i]?.v.some((v) => v.ev.some((e) => e.k === 'n')))); if (j < 0 || !notes) continue; n++; if (tune(s, k, k + 1) === tune(s, j, j + 1)) same_++; } return n >= 3 && same_ / n < 0.34; }
/** Takte, die in zwei Teilen stehen: [{ i, j, from, to, A: [a, b], B: [a, b], gleich }], a und b als Stellen im Stück, einschließlich. s.doppeltOk: bewusst beide behalten */
export function doubles(s) {
  const P = partsOf(s); const M = s.measures; const out = []; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const nr = (p) => new Set(M.slice(p.a, p.b).map((m) => m.n).filter((n) => n <= p.to)); const y = nr(P[j]); const both = [...nr(P[i])].filter((n) => n && y.has(n)).sort((a, b) => a - b); if (!both.length) continue; const [from, to] = [both[0], both[both.length - 1]]; const span = (p) => { let a = -1; let b = -1; for (let k = p.a; k < p.b; k++) if (M[k].n >= from && M[k].n <= to) { if (a < 0) a = k; b = k; } return [a, b]; }; const A = span(P[i]); const B = span(P[j]); if (M[A[0]].beide && M[A[0]].beide === M[B[0]].id) continue; out.push({ i, j, from, to, A, B, gleich: tune(s, A[0], A[1] + 1) === tune(s, B[0], B[1] + 1), fremd: foreign(s, A, B) }); } return out;
}
/** Von doppelten Takten die Fassung `weg` herausnehmen; Übeabschnitte darin gelten danach für die andere Fassung */
export function dropDouble(piece, bleibt, weg) { const s = piece.score; const M = s.measures; const to = new Map(); for (let k = weg[0]; k <= weg[1]; k++) { const n = M.slice(bleibt[0], bleibt[1] + 1).find((m) => m.n === M[k].n); if (n) to.set(M[k].id, n.id); } const L = partsOf(s).flatMap((p) => (weg[0] < p.b && weg[1] >= p.a ? [{ a: p.a, b: weg[0], teil: true }, { a: weg[1] + 1, b: p.b, teil: true }] : [{ a: p.a, b: p.b, teil: true }])); return arrange(piece, L, to); }
/** Teil k aus dem Stück nehmen; das Originalfoto bleibt erhalten */
export function removePart(piece, k) { return arrange(piece, partsOf(piece.score).filter((_, i) => i !== k).map((p) => ({ a: p.a, b: p.b, teil: true }))); }
/** Teil k an die Stelle z rücken */
export function movePart(piece, k, z) { const L = partsOf(piece.score).map((p) => ({ a: p.a, b: p.b, teil: true })); const [x] = L.splice(k, 1); L.splice(z, 0, x); arrange(piece, L); piece.score.teileOk = true; return piece; }
/** Passt Teil k an den vorigen? Kontrolle über Taktzahlen und Abschnittszeichen. Liefert null oder den Widerspruch in Worten */
export function seamError(s, k) { const P = partsOf(s); const [p, q] = [P[k - 1], P[k]]; const out = []; if (q.from !== p.to + 1) out.push(`Das erste Foto endet mit Takt ${p.to}, das nächste beginnt mit Takt ${q.from}.`); const [x, y] = [p.marks.at(-1), q.marks[0]]; if (x && y) { const num = (v) => (/^\d+$/.test(v) ? +v : v.length === 1 ? v.charCodeAt(0) : null); if (num(x) !== null && num(y) !== null && /^\d+$/.test(x) === /^\d+$/.test(y) && num(y) <= num(x)) out.push(`Auf Abschnitt ${x} würde Abschnitt ${y} folgen.`); } return out.length ? out.join(' ') : null; }
export function joinPart(s, k) { const i = partStarts(s)[k]; const m = s.measures[i]; delete m.teil; m.naht = true; renumber(s); }
/** Alle Seiten in Teil k wieder trennen */
export function splitPart(s, k) { const p = partsOf(s)[k]; for (let i = p.a + 1; i < p.b; i++) if (s.measures[i].page) { s.measures[i].teil = true; delete s.measures[i].naht; } }
/** Gedruckte Taktzahlen eines Teils: erster und (zur Kontrolle) letzter Takt. Liefert, wie viele Takte zu viel (+) oder zu wenig (-) gelesen sind */
export function numberPart(s, k, from, to = null) {
  const S = partStarts(s); const M = s.measures; const a = S[k]; const b = (S[k + 1] ?? M.length) - 1; const d = from - M[a].n; if (b + 1 < M.length && !M[b + 1].no) M[b + 1].no = M[b + 1].n; if (M[b].ende) { delete M[b].no; delete M[b].ende; }
  for (let i = a + 1; i <= b; i++) if (M[i].no) { M[i].no += d; if (M[i].no < 1) delete M[i].no; } if (a) M[a].no = from; else { s.firstNumber = from; if (from > 1) delete M[0].pickup; } delete M[a].frag; M[a].teil = a ? true : undefined; if (!a) delete M[a].teil; if (b + 1 < M.length) M[b + 1].teil = true; renumber(s); const off = to ? M[b].n - to : 0; if (off && to > from) { M[b].no = to; M[b].ende = 1; renumber(s); } return off;
}
