// Balken auf der Originalseite finden: Welche benachbarten Noten stehen unter einem gemeinsamen Balken? Daraus ergeben sich die Gruppen in 5/8, 7/8 …
import { ink } from './marks.js'; import { choices, takeBeams } from './core/groups.js'; import { contexts } from './core/model.js';
/** Schwarzweißbild der ganzen Seite, in Feldern bestimmt, damit Schatten auf Fotos nicht stören */
export function pageInk(bmp, nx = 6, ny = 9) {
  const W = bmp.width; const H = bmp.height; const D = new Uint8Array(W * H); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = Math.floor((i * W) / nx); const y = Math.floor((j * H) / ny); const w = Math.floor(((i + 1) * W) / nx) - x; const h = Math.floor(((j + 1) * H) / ny) - y; const T = ink(bmp, x, y, w, h); for (let r = 0; r < h; r++) D.set(T.subarray(r * w, (r + 1) * w), (y + r) * W + x); } return D;
}
/** Abstand zweier Notenlinien: häufigste Höhe von weißem und schwarzem Lauf zusammen */
export function lineGap(D, W, H) {
  const n = new Uint32Array(200); for (let x = Math.round(W * 0.1); x < W * 0.9; x += Math.max(1, Math.round(W / 300))) { let last = -1; let was = 0; for (let y = 0; y < H; y++) { const d = D[y * W + x]; if (d && !was) { if (last >= 0 && y - last < 200) n[y - last]++; last = y; } was = d; } } let b = 0; let v = 0; for (let i = 6; i < 199; i++) { const s = n[i - 1] + 2 * n[i] + n[i + 1]; if (s > v) { v = s; b = i; } } return b;
}
/** Balken in einem Bildstreifen: [{ x: Hälse von links nach rechts, y: Höhe der Köpfe am anderen Halsende }]; u: Linienabstand */
export function findBeams(D, W, H, u, top, end) {
  top = Math.max(0, Math.round(top)); end = Math.min(H - 1, Math.round(end)); const gap = Math.max(2, Math.round(0.4 * u)); const done = []; let live = [];
  for (let x = 0; x < W; x++) {
    const R = []; let s = -1; for (let y = top; y <= end + 1; y++) { const d = y <= end && D[y * W + x]; if (d && s < 0) s = y; if (!d && s >= 0) { if (y - s >= 0.34 * u && y - s < 2.8 * u) R.push([s, y - 1]); s = -1; } }
    const next = []; for (const c of live) { const k = R.findIndex((r) => r && r[0] <= c.r[1] && r[1] >= c.r[0] && Math.abs(r[0] + r[1] - c.r[0] - c.r[1]) < 1.2 * u); if (k >= 0) { c.r = R[k]; R[k] = null; c.x1 = x; c.p.push([x, (c.r[0] + c.r[1]) / 2]); next.push(c); } else if (x - c.x1 <= gap) next.push(c); else done.push(c); }
    for (const r of R) if (r) next.push({ r, x0: x, x1: x, p: [[x, (r[0] + r[1]) / 2]] }); live = next;
  }
  const out = []; const at = (x, y) => x >= 0 && x < W && y >= 0 && y < H && D[y * W + x];
  for (const c of [...done, ...live]) {
    if (c.x1 - c.x0 < 1.1 * u) continue; const A = c.p[0]; const B = c.p[c.p.length - 1]; const m = (B[1] - A[1]) / Math.max(1, B[0] - A[0]); if (Math.abs(m) > 0.8 || c.p.some(([x, y]) => Math.abs(y - A[1] - m * (x - A[0])) > 0.6 * u)) continue; const stems = []; let run = null;
    for (let x = Math.round(c.x0 - gap); x <= c.x1 + gap + 1; x++) { const y0 = Math.round(A[1] + m * (x - A[0])); let best = 0; for (const d of [-1, 1]) { let y = y0; let n = 0; while (at(x, y) || at(x, y + d)) { y += d; n++; } if (n > Math.abs(best)) best = n * d; } if (Math.abs(best) > 1.7 * u && x <= c.x1 + gap) { if (!run) run = { a: x, n: best, y: y0 }; if (Math.abs(best) > Math.abs(run.n)) run.n = best; run.b = x; } else if (run) { if (run.b - run.a < 0.8 * u) stems.push(run); run = null; } }
    if (stems.length > 1) out.push({ x: stems.map((s) => (s.a + s.b) / 2), y: stems.reduce((a, s) => a + s.y + s.n, 0) / stems.length, l: A[1] });
  }
  // Doppelte Balken der Sechzehntel sind ein Balken
  return out.sort((a, b) => b.x.length - a.x.length).filter((b, i, L) => !L.slice(0, i).some((o) => Math.min(o.x[o.x.length - 1], b.x[b.x.length - 1]) - Math.max(o.x[0], b.x[0]) > -0.3 * u && Math.abs(o.y - b.y) < 3 * u)).sort((a, b) => a.x[0] - b.x[0]);
}
/** Balken den Noten einer Zeile zuordnen. notes: [{ id, x, mi, can }] der Reihe nach; die gelesenen Stellen dürfen einzeln danebenliegen. Trägt je Note in joins ein, ob sie mit der vorigen verbunden ist */
export function matchBeams(notes, beams, u, joins) {
  const N = notes.length; const M = beams.length; const cap = 4 * u; const near = (n, x) => Math.min(cap, Math.abs(n.x - x)); const V = Array.from({ length: N + 1 }, () => new Float64Array(M + 1).fill(Infinity)); const P = Array.from({ length: N + 1 }, () => new Int8Array(M + 1)); V[0][0] = 0;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const v = V[i][j]; if (v === Infinity) continue; if (i < N && v + (notes[i].can ? 1.5 * u : 0) < V[i + 1][j]) { V[i + 1][j] = v + (notes[i].can ? 1.5 * u : 0); P[i + 1][j] = 1; } if (j < M) { const k = beams[j].x.length; if (v + 3 * u * k < V[i][j + 1]) { V[i][j + 1] = v + 3 * u * k; P[i][j + 1] = 2; } const S = notes.slice(i, i + k); if (S.length === k && S.every((n) => n.can && n.mi === S[0].mi)) { const w = v + S.reduce((a, n, q) => a + near(n, beams[j].x[q]), 0); if (w < V[i + k][j + 1]) { V[i + k][j + 1] = w; P[i + k][j + 1] = 3; } } } }
  let i = N; let j = M; while (i || j) { const p = P[i][j]; if (p === 1) { i--; } else if (p === 2) j--; else { const k = beams[--j].x.length; i -= k; for (let q = 0; q < k; q++) joins.set(notes[i + q].id, q > 0); } }
}
/** Takte mit wählbaren Gruppen, deren Balken noch nicht gelesen sind */
export const wantsBeams = (score) => !score.gbRead && contexts(score, score.parts[0]).some((c) => choices(c.time).length > 1 && c.time.bt >= 8);
/** Liest die Balken von den Originalseiten in m.gb; blobs: Seitenbilder. Liefert die Zahl der Takte mit Ergebnis */
export async function readBeams(score, blobs) {
  const ctx = contexts(score, score.parts[0]); const joins = new Map(); const lines = []; let from = 0; score.measures.forEach((m, i) => { if (i && (m.page || m.sys)) { lines.push([from, i - 1]); from = i; } }); lines.push([from, score.measures.length - 1]); const want = (mi) => ctx[mi].time.bt >= 8 && choices(ctx[mi].time).length > 1; const pages = new Map();
  for (const [a, b] of lines) { let any = false; for (let i = a; i <= b; i++) any ||= want(i); if (!any) continue; for (const p of score.parts) for (let vi = 0; vi < p.m[a].v.length; vi++) { const notes = []; for (let mi = a; mi <= b; mi++) for (const e of p.m[mi].v[vi]?.ev || []) if (!e.gr && e.k === 'n' && e.img) notes.push({ id: e.id, x: e.img[1], y: e.img[2], pg: e.img[0], mi, can: !e.full && e.dur.b >= 8 }); if (notes.length < 2) continue; const { pg } = notes[0]; if (!pages.has(pg)) pages.set(pg, []); pages.get(pg).push(notes.filter((n) => n.pg === pg)); } }
  for (const [pg, L] of pages) { if (!blobs[pg]) continue; const bmp = await createImageBitmap(blobs[pg]); const W = bmp.width; const H = bmp.height; const D = pageInk(bmp); bmp.close(); const u = lineGap(D, W, H); if (u < 5) continue; for (const notes of L) { const ys = notes.map((n) => n.y).sort((x, y) => x - y); const mid = ys[ys.length >> 1]; matchBeams(notes, findBeams(D, W, H, u, mid - 8 * u, mid + 8 * u).filter((q) => Math.abs(q.y - mid) < 4 * u), u, joins); } }
  score.gbRead = true; return takeBeams(score, joins);
}
