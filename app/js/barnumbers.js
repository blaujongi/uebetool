// Gedruckte Taktnummern am Zeilenanfang lesen und mit der Zählung der Erkennung abgleichen (Tesseract, auf dem Gerät)
import { textReader } from './heading.js'; import { paperWhite, toCanvas } from './papier.js'; import { scanMarks, settle, lineBars, blobs } from './marks.js'; import { partStarts } from './core/einfuegen.js'; import { halves, joinAt } from './core/striche.js'; import { suggestTime, takeSuggestion } from './core/angaben.js'; import { movements, numberAt, renumber } from './core/model.js';
/**
 * starts: Index des ersten Takts jeder Notenzeile; reads: je Zeile die dort gelesenen Zahlen; pickup: Seite beginnt mit Auftakt.
 * Ergebnis { first, sure, lines: [{ line, printed }], off: Zeilen, ab denen Druck und Zählung auseinanderlaufen } oder null
 */
export function decide(starts, reads, pickup = false) {
  const votes = new Map(); reads.forEach((l, i) => { for (const n of new Set(l)) { const f = n - starts[i]; if (f < 0 || (f === 0 && !pickup)) continue; const v = votes.get(f) || []; v.push(i); votes.set(f, v); } }); if (!votes.size) return null;
  // Fehlt der Erkennung unterwegs ein Takt, stimmen die oberen Zeilen untereinander überein und die unteren untereinander: Dann gilt oben.
  const best = [...votes].sort((a, b) => b[1].length - a[1].length || a[1][0] - b[1][0]); let [f, v] = best[0]; const up = best.find(([g, w]) => w[0] < v[0] && w.length >= 2 && g > 1 && Math.abs(g - f) <= 3); if (up) [f, v] = up;
  const sure = v.length >= 2; if (!sure && (starts.length > 2 || f + starts[v[0]] < 2)) return null;
  const off = []; reads.forEach((l, i) => { if (l.length && !v.includes(i) && l.some((n) => n - starts[i] !== f && Math.abs(n - starts[i] - f) <= 4)) off.push({ line: i + 1, printed: l.find((n) => Math.abs(n - starts[i] - f) <= 4), counted: starts[i] + f }); });
  // Stimmen mehrere Zeilen in derselben Abweichung überein, gilt ab dort die gedruckte Zahl
  const fix = off.filter((o, i) => { const d = o.printed - o.counted; const e = i && off[i - 1].printed - off[i - 1].counted === d; return !e && off[i + 1] && off[i + 1].printed - off[i + 1].counted === d; }).map((o) => ({ mi: starts[o.line - 1], no: o.printed }));
  return { fix, first: pickup && f === 0 ? 1 : f, pickup: pickup && f === 0, sure, lines: v.map((i) => ({ line: i + 1, printed: starts[i] + f })), off };
}
/** Streifen links über einer Notenzeile, vergrößert; was von unten hineinragt (Schlüssel, Hälse), wird entfernt */
export function strip(bmp, [x, y, unit]) {
  const sx = Math.max(0, x - 2.5 * unit); const sy = Math.max(0, y - 6 * unit); const w = Math.min(bmp.width - sx, 9 * unit); const hh = y - 0.35 * unit - sy; if (hh < unit || w < unit) return null; const k = Math.min(6, 30 / unit); const { L, W, H } = paperWhite(bmp, sx, sy, w, hh, k, unit);
  const cut = 170; const weg = new Uint8Array(W * H); const todo = []; for (let xx = 0; xx < W; xx++) for (let yy = H - 4; yy < H; yy++) if (L[yy * W + xx] < cut) todo.push(yy * W + xx);
  while (todo.length) { const i = todo.pop(); if (L[i] >= cut || weg[i]) continue; weg[i] = 1; const xx = i % W; for (const q of [i - 1, i + 1, i - W, i + W]) if (q >= 0 && q < W * H && Math.abs((q % W) - xx) < 2 && L[q] < cut) todo.push(q); }
  // Rahmen von Abschnittszeichen, Bögen und angeschnittene Zeichen am Rand stehen zu lassen stört das Lesen der Zahl daneben
  const D = new Uint8Array(W * H); for (let i = 0; i < D.length; i++) D[i] = L[i] < cut && !weg[i] ? 1 : 0; const u = unit * k; for (const b of blobs(D, W, H, 0.3 * u)) if (b.h > 2.2 * u || b.w > 2.2 * u || ((b.y < 2 || b.x < 2 || b.x + b.w > W - 2) && b.h > 0.9 * u)) for (let yy = b.y; yy < b.y + b.h; yy++) for (let xx = b.x; xx < b.x + b.w; xx++) { const thin = Math.min(xx - b.x, b.x + b.w - 1 - xx, yy - b.y, b.y + b.h - 1 - yy) < 0.45 * u; if (D[yy * W + xx] && (b.n > 0.35 * b.w * b.h || b.w < 0.9 * u || thin)) weg[yy * W + xx] = 1; }
  // Auch den grauen Rand des Entfernten löschen, sonst hält die Texterkennung ihn für Zeichen und verwirft die Zahl daneben
  const r = Math.max(2, Math.round(k)); for (let i = 0; i < weg.length; i++) { if (!weg[i]) continue; const xx = i % W; const yy = (i - xx) / W; for (let b = Math.max(0, yy - r); b <= Math.min(H - 1, yy + r); b++) for (let a = Math.max(0, xx - r); a <= Math.min(W - 1, xx + r); a++) L[b * W + a] = 255; } return toCanvas(L, W, H);
}
/** Oberste Notenzeile jedes Systems aus dem Erkennungsergebnis */
export function tops(r, k) { const s = r.staffs || []; const rows = k === r.k && r.rows?.reduce((a, b) => a + b, 0) === s.length ? r.rows : s.length % k ? null : Array(s.length / k).fill(k); if (!rows) return []; let i = 0; return rows.map((n) => { const t = s[i]; i += n; return t; }); }
/** Wie decide, zusätzlich je Satz: segs = Index des ersten Takts jedes Satzes. anchors: gedruckte Zahl am Satzanfang, unabhängig von den anderen Sätzen */
export function decideAll(starts, reads, pickup, segs) {
  const all = decide(starts, reads, pickup); const anchors = []; segs.forEach((a, j) => {
    const b = segs[j + 1] ?? Infinity; const I = starts.flatMap((x, i) => (x >= a && x < b ? [i] : [])); const own = decide(I.map((i) => starts[i] - a), I.map((i) => reads[i]), pickup && !a); const f = all ? all.first + a - (all.pickup ? 1 : 0) : null; if (!a) return;
    if (own?.sure && own.lines.length > 1) { if (own.first !== f || all?.fix.some((x) => x.mi < a)) anchors.push({ mi: a, no: own.first }); else anchors.push({ mi: a, no: f }); } else if (all && all.lines.some((l) => I.includes(l.line - 1)) && !all.fix.some((x) => x.mi <= a)) anchors.push({ mi: a, no: f });
  }); return all ? { ...all, anchors } : anchors.length ? { first: 0, fix: [], off: [], lines: [], sure: false, anchors } : null;
}
/** results: Erkennung je Seite, k: Zeilen je System, blobs: Seitenbilder. Liest Taktzahlen und Abschnittszeichen (marks). Auf langsamen Geräten zählt nach `ms`, was bis dahin gelesen ist. */
export async function readBarNumbers(score, results, k, blobs, { ms = 90000, say = () => {} } = {}) {
  const t0 = Date.now(); const up = !!score.measures[0].pickup; const spent = () => Date.now() - t0; const late = () => spent() > ms && (decide(S, R, up)?.sure || spent() > 2 * ms);
  const starts = [[]]; score.measures.forEach((m, i) => { if (i && m.page) starts.push([]); if (!i || m.page || m.sys) starts[starts.length - 1].push(i); }); if (starts.length !== results.length) return null; const flat = starts.flat(); const t = await textReader(); const S = []; const R = []; const found = [];
  try {
    for (const [p, r] of results.entries()) {
      const T = tops(r, r.alt?.[k] && r.k !== k ? k : r.k || 1); if (T.length !== starts[p].length) continue; const bmp = await createImageBitmap(blobs[p]);
      for (const [i, box] of T.entries()) { if (late()) break; say(S.length + 1); S.push(starts[p][i]); const c = strip(bmp, box); const words = c ? await t.words(c, '0123456789') : []; R.push(words.filter((w) => w.conf >= 40 && /^\d{1,4}$/.test(w.text) && w.h > 9).map((w) => +w.text)); }
      const low = (r.staffs || []).map((s) => s[1] + 5 * s[2]); const rows = T.map((box, i) => ({ bmp, box, above: Math.max(0, ...low.filter((y) => y < box[1])), bars: lineBars(score, starts[p][i], (flat[flat.indexOf(starts[p][i]) + 1] ?? score.measures.length) - 1, p) })); found.push(...await scanMarks(rows, t, () => spent() > 2.5 * ms)); bmp.close();
    }
  } finally { await t.end(); } const marks = settle(found); const c = decideAll(S, R, up, movements(score)); const sign = marks.filter((m) => /^\d+$/.test(m.mark)).map((m) => ({ mi: m.mi, no: +m.mark })); const parts = partStarts(score); const chains = up ? [] : chainsOf([...S.flatMap((mi, i) => R[i].map((no) => ({ mi, no }))), ...sign], parts, movements(score), score.measures, leer(score)).filter((g) => parts.length > 1 || !c?.sure || ((c.off.length || leaps(g.A) || g.ganz) && g.A.length > c.lines.length));
  if (chains.length) return { first: 0, fix: [], off: [], lines: chains[0].A.map((x) => ({ printed: x.no })), anchors: [], sure: false, chains, marks }; return c || marks.length ? { ...(c || { first: 0, fix: [], off: [], lines: [], anchors: [], sure: false }), marks } : null;
}
/** Springt die Reihe irgendwo weit voraus (tacet)? */
const leaps = (A) => A.some((x, i) => i && x.no - A[i - 1].no > x.mi - A[i - 1].mi + 2);
/** Prüft, ob Takt i in allen Stimmen nur Pausen hat */
export const leer = (s) => (i) => s.parts.every((p) => p.m[i].v.every((v) => v.ev.every((e) => e.k === 'r')));
/** Springt die Zählung zwischen zwei Zahlen weit voraus und beginnt dazwischen eine neue Seite, fehlt dort etwas: Die neue Seite zählt dann rückwärts von ihrer ersten gelesenen Zahl.
 * Ist dazwischen eine Mehrtaktpause zu lang gelesen (rest: Takt ohne Noten), gilt dasselbe für die Zeile vor der nächsten Zahl. */
export function seitenweise(A, M, rest = () => false) { return A.flatMap((x, i) => { const y = A[i - 1]; if (!y) return [x]; const over = x.mi - y.mi - (x.no - y.no); if (over > -5 && over < 1) return [x]; let z = x.mi - 1; while (z > y.mi && !(M[z].page || (over > 0 && M[z].sys))) z--; if (z <= y.mi) return [x]; if (over < 0 && M[x.mi].page) return [x]; const no = x.no - (x.mi - z); if (over > 0) { let n = 0; for (let k = y.mi; k < z; k++) if (rest(k)) n++; if (n <= over || no <= y.no) return [x]; } else if (no <= y.no + z - y.mi) return [x]; return [{ ...x, mi: z, no }, x]; }); }
/**
 * Je Teil die Reihe der gedruckten Zahlen: [{ lo, hi, A, ganz }]. Mehrere Sätze in einem Teil (segs: erster Takt jedes Satzes, M: Takte) gelten nur dann gemeinsam,
 * wenn die Zählung durchläuft, also in jedem Satz mit wenigstens zwei Lesungen Zahlen der Reihe stehen (ganz). Sonst zählt jeder Satz für sich, siehe decideAll.
 */
export function chainsOf(all, parts, segs, M, rest) {
  const end = M.length; let n = 0; const seite = M.map((m, i) => (i && m.page ? ++n : n)); const L = all.map((x) => ({ ...x, seite: seite[x.mi] })).sort((a, b) => a.mi - b.mi || a.no - b.no); return parts.flatMap((lo, q) => {
    const hi = parts[q + 1] ?? end; const own = L.filter((x) => x.mi >= lo && x.mi < hi); const A = chain(own); if (!A) return []; const at = segs.filter((a) => a > lo && a < hi); const B = [lo, ...at, hi];
    if (at.length && B.slice(1).some((b, i) => { const I = (x) => x.mi >= B[i] && x.mi < b; return new Set(own.filter(I).map((x) => x.mi)).size >= 2 && !A.some(I); })) return []; return [{ lo, hi, A: seitenweise(A, M, rest), ganz: at.length > 0 }];
  });
}
/**
 * Längste glaubwürdige Reihe gedruckter Zahlen, wenn jede Zeile um eine andere Zahl von Takten daneben liegt (gestrichelte Linien als Taktstriche gelesen).
 * A: [{ mi, no }] in Seitenreihenfolge, auch mehrere Lesungen je Takt. Liefert die Reihe ab drei Zahlen oder null
 */
export function chain(A) {
  // Zwischen zwei Seiten können Blätter fehlen, dort ist ein größerer Sprung möglich (seite). Nach „tacet“ oder einer langen Pause springt die Zählung weit voraus (513, danach 544). Das gilt nur, wenn die Zahlen danach untereinander wieder passen.
  const near = (y, x) => { const d = x.no - y.no; const g = x.mi - y.mi; return g > 0 && d > 0 && d >= 0.4 * g && d <= g + 4; }; const leap = (y, x) => { const d = x.no - y.no; const g = x.mi - y.mi; return g > 0 && d > g + 4 && d <= g + ((x.seite ?? 0) === (y.seite ?? 0) ? 150 : 1500); };
  // Je Zahl zwei Stände: [0] gerade erst angesprungen, [1] durch wenigstens eine passende Nachbarzahl bestätigt. Gesprungen wird nur von und zu bestätigten Zahlen.
  const T = []; let best = null; const better = (a, n, prev) => (!a || n > a.n ? { n, prev } : a); A.forEach((x, q) => { let a = { n: 1, prev: null }; let b = null; for (let r = q - 1; r >= 0; r--) { if (near(A[r], x)) for (const k of [0, 1]) { if (T[r][k]) b = better(b, T[r][k].n + 1, [r, k]); } else if (T[r][1] && leap(A[r], x)) a = better(a, T[r][1].n + 0.5, [r, 1]); } T[q] = [a, b]; if (b && (!best || b.n > best.n)) best = { n: b.n, prev: [q, 1] }; });
  const out = []; for (let p = best?.prev; p; p = T[p[0]][p[1]].prev) out.unshift(A[p[0]]);
  return out.length >= 3 ? out : null;
}
/**
 * Takte eines Teils [lo, hi) nach den gedruckten Zahlen A richten: Striche, die einen Takt zerschneiden, werden gestrichelte Linien. Übeabschnitte von piece wandern mit.
 * Liefert { first, joined, off }; off: Zahl der Stellen, die nicht aufgehen
 */
export function byPrint(piece, A, lo = 0, hi = piece.score.measures.length) {
  const score = piece.score; const M = score.measures; const extra = A.some((x, i) => i && x.mi - A[i - 1].mi > x.no - A[i - 1].no); let off = 0; if (extra) { const x = suggestTime(score); if (x && x.start >= lo && x.start < hi) takeSuggestion(score, x); }
  const cut = []; let good = 0; A.forEach((x, i) => { if (!i) return; const y = A[i - 1]; const d = x.mi - y.mi - (x.no - y.no); if (!d) return; const L = d > 0 ? halves(score, y.mi, x.mi, d) : null; if (L) { cut.push(...L); good++; } else off++; });
  if (good) cut.push(...halves(score, lo, A[0].mi), ...halves(score, A[A.length - 1].mi, hi)); const end = M[hi]; const P = A.map((x) => ({ id: M[x.mi].id, no: x.no })); if (end && !end.no) end.no = end.n; const joined = cut.length ? joinAt(piece, cut) : 0;
  const stop = end ? M.indexOf(end) : M.length; for (let i = lo; i < stop; i++) delete M[i].no; const at = P.map((x) => ({ mi: M.findIndex((m) => m.id === x.id), no: x.no })).filter((x) => x.mi >= 0); const first = at[0].no - (at[0].mi - lo); if (first > 0) { if (lo) M[lo].no = first; else score.firstNumber = first; delete M[lo].frag; } renumber(score); for (const x of at) if (M[x.mi].n !== x.no) { M[x.mi].no = x.no; renumber(score); } return { first, joined, off };
}
/** Gelesene Zahlen und Abschnittszeichen ins Stück übernehmen */
export function applyCount(score, c, piece = { score, sections: [], practice: null }) {
  const M = score.measures; if (!c) return; for (const x of c.marks || []) if (M[x.mi] && !M[x.mi].mark) M[x.mi].mark = x.mark; if (c.chains) { let joined = 0; let loose = 0; let first = 0; for (const g of [...c.chains].reverse()) { const r = byPrint(piece, g.A, g.lo, g.hi); joined += r.joined; loose += r.off; if (!g.lo) first = r.first; } Object.assign(c, { joined, loose, ...(first > 0 ? { first, sure: first > 1 } : {}) }); if (c.chains.some((g) => !g.lo)) return; } if (c.pickup) return; if (c.first > 1) { score.firstNumber = c.first; numberAt(score, 0, c.first); for (const x of c.fix) M[x.mi].no = x.no; } for (const x of c.anchors || []) M[x.mi].no = x.no; renumber(score);
}
