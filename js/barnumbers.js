// Gedruckte Taktnummern am Zeilenanfang lesen und mit der Zählung der Erkennung abgleichen (Tesseract, auf dem Gerät)
import { textReader } from './heading.js'; import { scanMarks, settle, lineBars } from './marks.js'; import { movements, numberAt, renumber } from './core/model.js';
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
function strip(bmp, [x, y, unit]) {
  const sx = Math.max(0, x - 2.5 * unit); const sy = Math.max(0, y - 6 * unit); const w = Math.min(bmp.width - sx, 9 * unit); const hh = y - 0.35 * unit - sy; if (hh < unit || w < unit) return null; const k = Math.min(6, 26 / unit); const c = document.createElement('canvas'); const pad = 24; c.width = Math.round(w * k) + 2 * pad; c.height = Math.round(hh * k) + 2 * pad;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, sx, sy, w, hh, pad, pad, c.width - 2 * pad, c.height - 2 * pad); const d = g.getImageData(0, 0, c.width, c.height); const a = d.data; const W = c.width; const H = c.height; let min = 255; let max = 0; const L = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) { const v = (a[i * 4] * 77 + a[i * 4 + 1] * 151 + a[i * 4 + 2] * 28) >> 8; L[i] = v; if (v < min) min = v; if (v > max) max = v; }
  const cut = min + (max - min) * 0.72; const todo = []; const low = H - pad - 2; for (let xx = pad; xx < W - pad; xx++) for (let yy = low - 2; yy <= low + 1; yy++) if (L[yy * W + xx] < cut) todo.push(yy * W + xx);
  while (todo.length) { const i = todo.pop(); if (L[i] >= cut) continue; L[i] = max; const xx = i % W; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && Math.abs((j % W) - xx) < 2 && L[j] < cut) todo.push(j); }
  for (let i = 0; i < W * H; i++) { const v = Math.min(255, Math.max(0, ((L[i] - min) / Math.max(1, max - min)) * 255)); a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = v > 215 ? 255 : v; a[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); return c;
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
  } finally { await t.end(); } const marks = settle(found); const c = decideAll(S, R, up, movements(score)); return c || marks.length ? { ...(c || { first: 0, fix: [], off: [], lines: [], anchors: [], sure: false }), marks } : null;
}
/** Gelesene Zahlen und Abschnittszeichen ins Stück übernehmen */
export function applyCount(score, c) {
  const M = score.measures; if (!c) return; for (const x of c.marks || []) if (M[x.mi] && !M[x.mi].mark) M[x.mi].mark = x.mark; if (c.pickup) return; if (c.first > 1) { score.firstNumber = c.first; numberAt(score, 0, c.first); for (const x of c.fix) M[x.mi].no = x.no; } for (const x of c.anchors || []) M[x.mi].no = x.no; renumber(score);
}
