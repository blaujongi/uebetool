// Eigene Übungen in andere Tonarten setzen und an den Tonumfang anpassen. Das Original bleibt unberührt, es entsteht immer eine neue Fassung.
// Oktavlage: erst die ganze Übung, sonst ganze Phrasen. Einzelne Töne werden nie versetzt; geht es nicht auf, sagt das Ergebnis es.
import { clone, contexts, writtenMidi, ottavaSemis, eventTicks, measureTicks, rangeHash, renumber, PPQ } from './model.js'; import { transposePitch } from './transpose.js';

const FIFTHS = [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1]; const mod = (a, n) => ((a % n) + n) % n;
const partOf = (score, p, pi) => { const i = pi ?? score.parts.findIndex((x) => x.inst === p.id); return score.parts[i] ? i : 0; };
/** Einstimmige Instrumente lesen von einem zweizeiligen Blatt nur die obere Zeile */
const voices = (part, p) => part.m.map((m) => m.v.filter((v) => (p.staves || 1) > 1 || !v.st)); const oneLine = (part, p) => part.staves > 1 && (p.staves || 1) < 2;
const height = (q, e) => writtenMidi(q) + ottavaSemis(e);
const heights = (evs) => evs.flatMap((e) => (e.k === 'n' ? e.p.map((q) => height(q, e)) : []));

/** Tonart des Blatts: Vorzeichen f und Dur oder Moll, erkannt am tiefsten Ton des Schlusses */
export function keyOf(score, p = {}, pi) {
  const part = score.parts[partOf(score, p, pi)]; const f = contexts(score, part)[0]?.key || 0; const last = voices(part, p).flatMap((m) => m[0]?.ev || []).filter((e) => e.k === 'n' && e.p.length).pop(); if (!last) return { f, mode: 'dur' };
  return { f, mode: mod(Math.min(...heights([last])), 12) === mod(9 + 7 * f, 12) ? 'moll' : 'dur' };
}
/** Alle Vorzeichen auf die zwölf der Auswahl bringen, z. B. Cis-Dur als Des-Dur */
export const circleKey = (f) => (f > 6 ? f - 12 : f < -5 ? f + 12 : f);

/** Grenzen, an denen eine Phrase endet: Pause, Atemzeichen, Fermate, Doppelstrich, Wiederholung oder ein langer Ton. Nie in einem Bogen, Haltebogen oder einer Gruppe. */
export function phrases(score, part) {
  const lens = measureTicks(score); const l = []; part.m.forEach((m, mi) => (m.v[0]?.ev || []).forEach((e, i, a) => l.push({ e, mi, last: i === a.length - 1, t: eventTicks(e, lens[mi]) })));
  const ts = l.filter((x) => x.e.k === 'n' && !x.e.gr).map((x) => x.t).sort((a, b) => a - b); const mid = ts[ts.length >> 1] || PPQ; const out = []; let cur = []; let open = 0;
  l.forEach((x, i) => {
    cur.push(x); const { e } = x; open = Math.max(0, open + (e.sl || 0) - (e.se || 0)); const n = l[i + 1]; if (!n) return; const M = score.measures[x.mi]; const t = e.dur?.t?.g;
    if (e.gr || e.tie || (open && e.k === 'n') || (t && n.e.dur?.t?.g === t) || n.e.k === 'r') return;
    if (e.k === 'r' || e.br || e.ferm || (x.last && (M.bar || M.re || score.measures[n.mi].rs)) || (x.t >= 2 * PPQ && x.t >= 2 * mid)) { open = 0; out.push(cur); cur = []; }
  });
  if (cur.length) out.push(cur);
  // Zu kurze Stücke gehören zur Phrase davor
  return out.reduce((a, c) => { const n = c.filter((x) => x.e.k === 'n').length; if (a.length && (n < 3 || a[a.length - 1].filter((x) => x.e.k === 'n').length < 3)) a[a.length - 1].push(...c); else a.push([...c]); return a; }, []);
}

/** Oktaven je Phrase: alles im Umfang, wenige Wechsel, kleine Sprünge an den Nahtstellen. null, wenn es nicht aufgeht */
function byPhrase(ph, cand, near, R) {
  let rows = [new Map([[null, { c: 0, way: [] }]])];
  for (const x of ph) {
    const h = heights(x.map((y) => y.e)); const next = new Map();
    for (const s of h.length ? cand : [near]) {
      if (h.some((m) => m + s < R[0] || m + s > R[1])) continue; let best = null;
      for (const [, { c, way }] of rows[rows.length - 1]) { const b = way[way.length - 1]; const seam = b && b.end !== null && h.length && b.s !== s ? 4 + Math.abs(h[0] + s - b.end) / 6 : 0; const v = c + Math.abs(s - near) / 6 + seam; if (!best || v < best.c) best = { c: v, way: [...way, { s, end: h.length ? h[h.length - 1] + s : b?.end ?? null }] }; }
      if (best) next.set(s, best);
    }
    if (!next.size) return null; rows.push(next);
  }
  return [...rows.pop().values()].sort((a, b) => a.c - b.c)[0].way.map((x) => x.s);
}

/**
 * Wie kommt das Blatt in Tonart f (Vorzeichen, null: wie im Original) in den Umfang R (notiert)? lage: auto, nah, hoch, tief
 * → { semis, shifts: Oktavversatz je Phrase oder null, art: 'passt' | 'phrasen' | 'nicht', moved: [{ from, to, okt }], out, lo, hi }
 */
export function planFor(score, p, R, { f = null, lage = 'auto', pi } = {}) {
  const i = partOf(score, p, pi); const part = score.parts[i]; const V = voices(part, p); const f0 = keyOf(score, p, i).f; const to = f ?? f0; const base = mod(7 * (to - f0), 12); const all = heights(V.flatMap((m) => m.flatMap((v) => v.ev))); if (!all.length) return { semis: 0, shifts: null, art: 'passt', moved: [], out: 0, lo: null, hi: null, f: to };
  const lo = Math.min(...all); const hi = Math.max(...all); const clef = (p.staves || 1) > 1 || part.staves > 1 ? null : p.clef; const c0 = part.clefs?.[0]; const same = !clef || !c0 || (clef.s === c0.s && clef.l === c0.l && (clef.o || 0) === (c0.o || 0));
  // Gleicher Schlüssel: nah am Original. Sonst: in die Mitte des Umfangs
  const goal = same ? 0 : (R[0] + R[1]) / 2 - (lo + hi) / 2; const cand = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((o) => base + 12 * o).filter((s) => lo + s >= 12 && hi + s <= 120).sort((a, b) => Math.abs(a - goal) - Math.abs(b - goal) || a - b); const near = cand[0]; const out = (s) => all.filter((m) => m + s < R[0] || m + s > R[1]).length;
  const end = (s, art, x = {}) => ({ semis: s, shifts: null, art, moved: [], out: out(s), lo: lo + s, hi: hi + s, f: to, ...x });
  if (lage !== 'auto') { const s = near + ({ hoch: 12, tief: -12 }[lage] || 0); return end(s, out(s) ? 'nicht' : 'passt'); }
  const fit = cand.find((s) => !out(s)); if (fit !== undefined) return end(fit, 'passt');
  const best = [...cand].sort((a, b) => out(a) - out(b))[0];
  if (part.staves === 1 && V.every((m) => m.length === 1)) {
    const ph = phrases(score, part); const way = ph.length > 1 ? byPhrase(ph, cand, best, R) : null;
    if (way) { const count = new Map(); way.forEach((s, k) => count.set(s, (count.get(s) || 0) + ph[k].length)); const main = [...count].sort((a, b) => b[1] - a[1])[0][0]; const moved = []; way.forEach((s, k) => { const okt = (s - main) / 12; if (!okt) return; const from = ph[k][0].mi; const t = ph[k][ph[k].length - 1].mi; const l = moved[moved.length - 1]; if (l && l.k === k - 1 && l.okt === okt) { l.to = t; l.k = k; } else moved.push({ from, to: t, okt, k }); });
      const hs = ph.flatMap((x, k) => heights(x.map((y) => y.e)).map((m) => m + way[k])); return end(main, 'phrasen', { shifts: way.map((s) => (s - main) / 12), out: 0, lo: Math.min(...hs), hi: Math.max(...hs), moved: moved.map(({ k, ...x }) => x) }); }
  }
  return end(best, 'nicht');
}

/** Neue Fassung des Blatts nach diesem Plan. Takte und ihre Kennungen bleiben, damit Anmerkungen am Platz sind. */
export function adapt(score, p, plan, { pi } = {}) {
  const s = clone(score); const i = partOf(s, p, pi); const part = s.parts[i]; const flat = oneLine(part, p); const ph = plan.shifts ? phrases(s, part) : null; const oct = new Map(); ph?.forEach((x, k) => x.forEach((y) => oct.set(y.e.id, plan.shifts[k]))); const ctx = contexts(s, part); const d = plan.f - ctx[0].key; const steps = (7 * plan.semis - d) / 12;
  part.m.forEach((m, k) => {
    let key = ctx[k].key + d; let st = steps; if (key > 7) { key -= 12; st += 1; } else if (key < -7) { key += 12; st -= 1; } if (m.key !== undefined || !k) m.key = key;
    if (flat) m.v = m.v.filter((v) => !v.st); for (const v of m.v) for (const e of v.ev) if (e.p?.length) { e.p = e.p.map((q) => transposePitch(q, st, plan.semis)); const o = oct.get(e.id); if (o) for (const q of e.p) q.o += o; }
  });
  if (flat) { part.staves = 1; part.clefs = part.clefs.slice(0, 1); }
  const c0 = part.clefs?.[0]; if (part.staves === 1 && p.clef && c0 && (c0.s !== p.clef.s || c0.l !== p.clef.l || (c0.o || 0) !== (p.clef.o || 0))) { part.clefs = [clone(p.clef)]; for (const m of part.m) { delete m.clef; for (const v of m.v) for (const e of v.ev) delete e.clef; } }
  s.parts = [part]; part.inst = p.id; part.tr = p.tr || 0; part.name = p.name; renumber(s); return s;
}
/** Ist die Fassung dasselbe wie das Original? Dann genügt das Original selbst. */
export const isOriginal = (score, p, plan, pi) => { const part = score.parts[partOf(score, p, pi)]; return !plan.semis && !plan.shifts && score.parts.length === 1 && !oneLine(part, p) && (part.tr || 0) === (p.tr || 0); };
/** Prüfsumme der Vorlage: Ändert sich das Original, entsteht die Fassung neu */
export const sourceMark = (score, p, pi) => { const i = partOf(score, p, pi); return `${rangeHash(score, i, 0, score.measures.length - 1)}.${contexts(score, score.parts[i])[0].key}`; };
/** Tonarten, in denen das Blatt ganz oder in Phrasen passt, die nächsten zum Original zuerst */
export function fitting(score, p, R, o = {}) { const f0 = circleKey(keyOf(score, p, o.pi).f); return FIFTHS.map((f) => ({ f, ...planFor(score, p, R, { ...o, f }) })).filter((x) => x.art !== 'nicht').sort((a, b) => (a.art === 'phrasen') - (b.art === 'phrasen') || Math.abs(a.semis) - Math.abs(b.semis) || Math.abs(a.f - f0) - Math.abs(b.f - f0)).map((x) => x.f); }
