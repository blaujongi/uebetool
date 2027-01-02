// Aufräumen: Doppeltes unter den Stücken finden und zusammenlegen. Nur Vorschläge; gelöscht wird nie, das Überzählige kommt ins Archiv.
import { lineStarts, uid } from './model.js'; import { works, typo } from './werke.js'; import { arrangeWork } from './saetze.js'; import { composerName, pieceName, rangeName, sectionLabel } from './naming.js'; import { sameSpan, tidySpan } from './stelle.js';
const live = (p) => (p.sections || []).filter((s) => s.id && !s.archiv);
/** Inhalt je Takt der ersten Stimme: Töne mit und ohne Dauer, dazu alles in Reihenfolge */
const content = (s) => (s.parts[0]?.m || []).map((m) => { const P = []; const D = []; const all = []; for (const v of m.v) for (const e of v.ev) { all.push([e.k, e.p?.map((x) => [x.s, x.a || 0, x.o]), e.dur, e.full]); if (e.k === 'n' && !e.gr) for (const x of e.p) { const t = `${x.s}${x.a || 0}${x.o}`; P.push(t); D.push(t + JSON.stringify(e.dur)); } } return { P, D, all: JSON.stringify(all) }; });
const dice = (a, b) => { const c = new Map(); for (const x of a) c.set(x, (c.get(x) || 0) + 1); let n = 0; for (const x of b) { const k = c.get(x); if (k) { n++; c.set(x, k - 1); } } return (2 * n) / (a.length + b.length); };
const like = (x, y) => (!x.P.length && !y.P.length ? null : !x.P.length || !y.P.length ? 0 : (dice(x.P, y.P) + dice(x.D, y.D)) / 2);
/** Steht b in a, an welcher Stelle auch immer? Einzelne falsch gelesene Takte stören nicht. Liefert { map: [Takt in a je Takt von b oder null], deckung } */
export function align(a, b) {
  const X = content(a); const Y = content(b); const n = X.length; const m = Y.length; const noted = Y.filter((y) => y.P.length).length; const none = { map: [], deckung: 0 }; if (noted < 2 || Y.reduce((t, y) => t + y.P.length, 0) < 8) return none;
  const SKIP = -0.3; let prev = new Float64Array(n + 1); const dir = Array.from({ length: m + 1 }, () => new Uint8Array(n + 1)); const S = [];
  for (let j = 1; j <= m; j++) { const cur = new Float64Array(n + 1); const row = S[j] = new Float64Array(n + 1); cur[0] = prev[0] + SKIP; dir[j][0] = 2; for (let i = 1; i <= n; i++) { const q = like(X[i - 1], Y[j - 1]); row[i] = q ?? -1; const d = prev[i - 1] + (q === null ? 0.05 : q - 0.5); const u = prev[i] + SKIP; const l = cur[i - 1] + SKIP; const v = Math.max(d, u, l); cur[i] = v; dir[j][i] = v === d ? 1 : v === u ? 2 : 3; } prev = cur; }
  let i = 0; for (let k = 1; k <= n; k++) if (prev[k] > prev[i]) i = k; const map = Array(m).fill(null); let hit = 0; for (let j = m; j > 0;) { const d = dir[j][i]; if (d === 1) { if (S[j][i] >= 0.7 || S[j][i] === -1) map[j - 1] = i - 1; if (S[j][i] >= 0.7) hit++; i--; j--; } else if (d === 2) j--; else i--; }
  return { map, deckung: hit / noted };
}
const ends = (s) => [s.measures[0]?.n || 1, s.measures[s.measures.length - 1]?.n || 1]; const insts = (p) => p.score.parts.map((x) => x.name).join('|').toLowerCase();
const value = (p) => live(p).length * 4 + (p.hinweis ? 2 : 0) + (p.recs?.length || 0) * 2 + (p.ink?.score?.length ? 2 : 0) + (composerName(p.score.composer) ? 1 : 0) + (p.pages?.length ? 1 : 0);
/** Wurde die Zählung eines Stücks aus mehreren Fotos schon mit dem Blatt verglichen? */
export const uncounted = (p) => (p.pages?.length || 0) > 1 && !p.score.gezaehlt && !p.ue && lineStarts(p.score).length > 1;
/**
 * Vorschläge: [{ key, art, … }]
 * art 'doppelt': a und b zeigen dieselben Takte (a ist die vollständigere Fassung) · 'teil': b steckt in a · 'titel': items eines Werks stehen in zwei Schreibweisen da, namen[0] ist die häufigere · 'zahlen': Zählung von p prüfen
 * sicher = false: nur Titel und Taktzahlen sind gleich, die Noten weichen ab. ok: Schlüssel, die so bleiben sollen.
 */
export function suggest(pieces, ok = []) {
  const no = new Set(ok); const out = []; const L = pieces.filter((p) => !p.archiv && !p.ue && p.score.measures.length); const gone = new Set();
  for (const g of works(L)) {
    const I = [...g.items].sort((x, y) => x.score.measures.length - y.score.measures.length || value(x) - value(y)); const { saetze } = arrangeWork(g.items, live);
    for (const [k, b] of I.entries()) { let best = null; for (const a of I.slice(k + 1)) { if (gone.has(a.id) || a.score.parts.length !== b.score.parts.length) continue; const x = align(a.score, b.score); const [p, q] = [ends(a.score), ends(b.score)]; const gleich = p[0] === q[0] && p[1] === q[1]; const sicher = x.deckung >= 0.6; if (!sicher && !(gleich && insts(a) === insts(b))) continue;
        if (!sicher) { const at = new Map(a.score.measures.map((m, i) => [m.n, i])); x.map = b.score.measures.map((m) => at.get(m.n) ?? null); } const M = x.map.filter((i) => i !== null); if (!M.length) continue; const beide = M[M.length - 1] - M[0] + 1 >= a.score.measures.length * 0.85; const c = { key: `${[a.id, b.id].sort().join('+')}`, art: beide ? 'doppelt' : 'teil', a, b, map: x.map, sicher, deckung: x.deckung, werk: g.name, satz: saetze.find((e) => e.teile.includes(b) && !e.teile.includes(a))?.label || '' }; if (!no.has(c.key) && (!best || c.sicher > best.sicher || (c.sicher === best.sicher && c.deckung > best.deckung + 0.05))) best = c; }
      if (best) { gone.add(b.id); out.push(best); } }
    const T = new Map(); const rest = g.items.filter((p) => !gone.has(p.id) && p.score.title); for (const p of rest) T.set(p.score.title, (T.get(p.score.title) || 0) + 1); const namen = [...T].sort((x, y) => y[1] - x[1]).map(([t]) => t); const key = 'titel+' + [...namen].sort().join('+');
    if (namen.length > 1 && namen.slice(1).some((t) => typo(t, namen[0])) && !no.has(key)) { const N = [namen[0], ...namen.slice(1).filter((t) => typo(t, namen[0]))]; out.push({ key, art: 'titel', namen: N, items: rest.filter((p) => N.includes(p.score.title)) }); }
  }
  for (const p of L) if (!gone.has(p.id) && uncounted(p) && !no.has('zahlen+' + p.id)) out.push({ key: 'zahlen+' + p.id, art: 'zahlen', p }); return out;
}
/** Umgekehrte Zuordnung, wenn die andere Fassung bleiben soll */
export const turn = (x) => { const map = Array(x.a.score.measures.length).fill(null); x.map.forEach((i, j) => { if (i !== null) map[i] = j; }); return { ...x, a: x.b, b: x.a, map }; };
/** Übeabschnitte von b an dieselben Noten in a übernehmen. a wird geändert, b nicht. Liefert { neu, ergaenzt, offen } (Anzahl), dazu ids: Kennung des Abschnitts in b → in a */
export function merge({ a, b, map, satz = '', art }) {
  const n = Object.defineProperty({ neu: 0, ergaenzt: 0, offen: 0 }, 'ids', { value: {} }); const last = b.score.measures.length - 1; const X = content(a.score); const Y = content(b.score); const near = (i, d, z) => { for (let k = i; d > 0 ? k <= z : k >= z; k += d) if (map[k] !== null && map[k] !== undefined) return [map[k], k === i]; return null; };
  const add = (s) => { const to = Math.min(s.to, last); const f = near(s.from, 1, to); const z = near(to, -1, s.from); if (!f || !z || z[0] < f[0]) { n.offen++; return; } const exact = (i, [k, same]) => same && X[k].all === Y[i].all; const r = tidySpan(a.score, { from: f[0], to: z[0], fromAt: exact(s.from, f) ? s.fromAt ?? null : null, toAt: exact(to, z) ? s.toAt ?? null : null });
    const have = a.sections.find((x) => x.id && !x.archiv && sameSpan(x, r)); if (have) n.ids[s.id] = have.id; if (have && !s.archiv) { let more = false; for (const k of ['hinweis', 'set', 'satz']) if (have[k] === undefined && s[k] !== undefined) { have[k] = structuredClone(s[k]); more = true; } if (more) n.ergaenzt++; return; }
    const auto = !s.name || sectionLabel(b.score, { ...s, zeichen: false }).main === rangeName(b.score, s.from, to, s); const { fromAt, toAt, ...rest } = structuredClone(s); void fromAt; void toAt; const t = { ...rest, ...r, id: uid('a') }; if (auto) t.name = pieceName(a.score, r.from, r.to, r); if (satz && t.satz === undefined) t.satz = satz; a.sections.push(t); n.ids[s.id] = t.id; n.neu++; };
  for (const s of b.sections || []) if (s.id) add(s);
  // Ein einzelnes Foto ohne eigene Abschnitte war selbst die Übestelle
  if (art === 'teil') { if (b.hinweis || (!live(b).length && b.score.measures.length <= 32)) add({ id: 'x', from: 0, to: last, used: b.updated || Date.now(), ...(b.hinweis ? { hinweis: b.hinweis } : {}) }); } else if (b.hinweis && !a.hinweis) a.hinweis = b.hinweis;
  if (!a.score.composer && b.score.composer) a.score.composer = b.score.composer; return n;
}
/** In Projekten steht danach die bleibende Fassung an derselben Stelle. Liefert die geänderten Projekte */
export function swapIn(programs, a, b) { const out = []; for (const g of programs) { const i = g.items.indexOf(b.id); if (i < 0) continue; if (g.items.includes(a.id)) g.items.splice(i, 1); else g.items[i] = a.id; out.push(g); } return out; }
