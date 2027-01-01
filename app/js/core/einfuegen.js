// Neue Seiten in ein gespeichertes Stück einsortieren: Die gedruckten Taktzahlen entscheiden, ob sie davor, dazwischen oder dahinter gehören.
// Noten, Abschnitte, Anmerkungen und Aufnahmen des Stücks bleiben, nur ihre Stellen rücken mit.
import { clone, contexts, fullRest, renumber, tidySlurs, uid } from './model.js'; import { appendPage } from './merge.js';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b); const starts = (M) => M.flatMap((m, i) => (!i || m.page ? [i] : []));
/** Was nach dem letzten Takt gilt, auch nach einem Schlüsselwechsel mitten darin */
const after = (s, p) => contexts({ measures: [...s.measures, {}] }, { ...p, m: [...p.m, { v: [] }] }).at(-1);
/** Steigen die Taktzahlen durchgehend? Bei mehreren Sätzen nicht, dann gehört Neues ans Ende. */
export const rising = (s) => s.measures.every((m, i, M) => !i || m.n > M[i - 1].n);
/** Zusammenhängende Takte als [[von, bis], …], getrennt an Lücken: 57–76 und 90–110 */
export function spans(s) { const out = []; if (!rising(s)) return s.measures.length ? [[s.measures[0].n || 1, s.measures[s.measures.length - 1].n]] : []; for (const m of s.measures) { if (!m.n) continue; const l = out[out.length - 1]; if (l && m.n === l[1] + 1) l[1] = m.n; else out.push([m.n, m.n]); } return out; }
/** Taktzahlen der neuen Seiten, die das Stück schon hat */
export function doubled(s, fresh) { if (!rising(s)) return []; const have = new Set(s.measures.map((m) => m.n)); return fresh.measures.map((m) => m.n).filter((n) => n && have.has(n)); }
/** Stelle im Stück, an die Takte von a bis b gehören */
export function placeOf(s, a, b = a) { const M = s.measures; if (!rising(s)) return M.length; const mixed = M.some((m) => m.n >= a && m.n <= b); const i = M.findIndex((m, k) => m.n > a && (!mixed || !k || m.page)); return i < 0 ? M.length : i; }
/** Takte a bis b als eigenes Stück, mit allem, was dort gilt */
function cut(s, a, b) { const C = s.parts.map((p) => contexts(s, p)[a]); const out = { ...s, measures: s.measures.slice(a, b), parts: s.parts.map((p, k) => ({ ...p, clefs: clone(C[k].clefs), m: p.m.slice(a, b).map((m, i) => { if (i) return m; const x = { ...m, key: C[k].key }; delete x.clef; return x; }) })) }; out.measures[0] = { ...out.measures[0], time: clone(C[0].time) }; return out; }
function put(piece, chunk, ids) {
  const s = piece.score; const M = s.measures; const at = placeOf(s, chunk.measures[0].n, chunk.measures[chunk.measures.length - 1].n); const no = chunk.measures[0].n; const add = chunk.measures.length; const S = starts(M); const known = ids.length && piece.pages.includes(ids[0]); const page = known ? piece.pages.indexOf(ids[0]) : S.length === piece.pages.length ? S.filter((i) => i < at).length : piece.pages.length;
  // Bilder der Seiten: neue Nummern für alles, was dahinter kommt
  const events = (x, f) => { for (const p of x.parts) for (const m of p.m) for (const v of m.v) for (const e of v.ev) if (e.img) f(e); }; if (!known) { events(s, (e) => { if (e.img[0] >= page) e.img[0] += ids.length; }); const P = {}; for (const [k, v] of Object.entries(piece.ink?.pages || {})) P[+k >= page ? +k + ids.length : k] = v; if (piece.ink) piece.ink.pages = P; piece.pages.splice(page, 0, ...ids); } events(chunk, (e) => { e.img[0] += page; });
  const tail = at < M.length ? cut(s, at, M.length) : null; const tailNo = tail?.measures[0].n; const C0 = s.parts.map((p) => contexts(s, p)[0]);
  // Vor dem ersten Takt: ein Hilfstakt vertritt den Anfang und fällt danach wieder weg
  const head = at ? { ...s, measures: M.slice(0, at), parts: s.parts.map((p) => ({ ...p, m: p.m.slice(0, at) })) } : { ...s, measures: [{ id: uid('m'), time: clone(C0[0].time) }], parts: s.parts.map((p, k) => ({ ...p, clefs: clone(C0[k].clefs), m: [{ key: C0[k].key, v: [{ st: 0, ev: [fullRest()] }] }] })) };
  appendPage(head, chunk); if (known) { delete head.measures[head.measures.length - add].page; head.measures[head.measures.length - add].sys = true; } if (!at) { const t = cut(head, 1, head.measures.length); head.measures = t.measures; head.parts = t.parts; delete head.measures[0].page; }
  if (tail) { head.parts.forEach((p, k) => { const c = after(head, p); const q = tail.parts[k]; if (!q) { p.m.push(...tail.measures.map(() => ({ v: [{ st: 0, ev: [fullRest()] }] }))); return; } if (q.m[0].key === c.key) delete q.m[0].key; q.clefs.forEach((x, st) => { if (!same(x, c.clefs[st])) (q.m[0].clef ||= {})[st] = x; }); p.m.push(...q.m); }); const f = tail.measures[0]; if (same(f.time, after(head, head.parts[0]).time)) delete f.time; f.no = tailNo; if (!at) f.page = true; else if (!f.page) f.sys = true; head.measures.push(...tail.measures); }
  const old = M.length; s.measures = head.measures; s.parts = head.parts; if (at) s.measures[at].no = no; else { s.firstNumber = no; delete s.measures[0].no; delete s.firstPage; } tidySlurs(s); renumber(s);
  const go = (i) => (i >= at ? i + add : i); const all = piece.practice && !piece.practice.sec && piece.practice.from === 0 && piece.practice.to === old - 1; for (const r of [...(piece.sections || []), piece.practice]) if (r && r.from >= 0) { r.from = go(r.from); if (r.to < old) r.to = go(r.to); } if (all) { piece.practice.from = 0; piece.practice.to = s.measures.length - 1; }
  for (const r of piece.recs || []) { for (const b of r.bars || []) b.mi = go(b.mi); for (const k of ['from', 'to']) if (r[k] !== undefined && r[k] !== null) r[k] = go(r[k]); } return chunk.measures.map((m) => m.id);
}
/** fresh: gelesene Seiten mit eingetragenen Taktzahlen, ids: ihre Bilder. fehlend: nur Takte nehmen, die das Stück noch nicht hat. Liefert die Kennungen der neuen Takte. */
export function insertPages(piece, fresh, ids, { fehlend = false } = {}) {
  renumber(piece.score); delete fresh.measures[0].pickup; renumber(fresh); const twice = new Set(fehlend ? doubled(piece.score, fresh) : []); const S = starts(fresh.measures); const each = S.length === ids.length; const out = []; const chunks = [];
  (each ? S : [0]).forEach((a, k) => { const b = (each && S[k + 1]) || fresh.measures.length; let from = -1; for (let i = a; i <= b; i++) { const use = i < b && !twice.has(fresh.measures[i].n); if (use && from < 0) from = i; else if (!use && from >= 0) { chunks.push([from, i, k]); from = -1; } } });
  const parts = chunks.map(([a, b, k]) => { const c = clone(cut(fresh, a, b)); c.parts.forEach((p) => p.m.forEach((m) => m.v.forEach((v) => v.ev.forEach((e) => { if (e.img && each) e.img[0] -= k; })))); return [c, each ? [ids[k]] : ids]; }); for (const [c, l] of parts) out.push(...put(piece, c, l));
  if (fresh.lost?.length) piece.score.lost = [...(piece.score.lost || []), ...fresh.lost.filter((x) => out.includes(x.m))]; return out;
}
