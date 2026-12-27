// Gedruckte Abschnittszeichen (Studierziffern, Buchstaben) über den Notenzeilen finden: im Rahmen, im Kreis oder als frei stehender Großbuchstabe
/** Dunkle Bildpunkte eines Ausschnitts (1 = dunkel) */
export function ink(bmp, x, y, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(bmp, x, y, w, h, 0, 0, w, h); const a = g.getImageData(0, 0, w, h).data; const L = new Uint8Array(w * h); const hist = new Uint32Array(256);
  for (let i = 0; i < L.length; i++) { L[i] = (a[i * 4] * 77 + a[i * 4 + 1] * 151 + a[i * 4 + 2] * 28) >> 8; hist[L[i]]++; } let n = 0; let paper = 255; for (let v = 255; v >= 0; v--) { n += hist[v]; if (n > L.length * 0.3) { paper = v; break; } }
  const cut = paper * 0.62; const D = new Uint8Array(w * h); for (let i = 0; i < L.length; i++) D[i] = L[i] < cut ? 1 : 0; return D;
}
/** Rechteckige Rahmen in einem Schwarzweißbild; u: Abstand zweier Notenlinien. Liefert [{ x, y, w, h }] */
export function frames(D, W, H, u) {
  const t = Math.max(1, Math.round(u / 11)); const at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && D[y * W + x]; const near = (x, y, dx, dy) => { for (let j = -dy; j <= dy; j++) for (let i = -dx; i <= dx; i++) if (at(x + i, y + j)) return true; return false; };
  const down = (x, y) => { let n = 0; let gap = 0; for (let j = y; j < H && gap < 3; j++) { if (near(x, j, t + 1, 0)) { n = j - y; gap = 0; } else gap++; } return n; };
  const out = []; for (let y = 0; y < H - 1.6 * u; y++) {
    for (let x = 0; x < W; x++) {
      if (!at(x, y) || at(x, y - 1)) continue; let e = x; let gap = 0; for (let q = x + 1; q < W && gap < 3; q++) if (near(q, y, 0, t)) { e = q; gap = 0; } else gap++;
      let a = x; gap = 0; for (let q = x - 1; q >= 0 && gap < 3; q--) if (near(q, y, 0, t)) { a = q; gap = 0; } else gap++;
      const w = e - a; if (w < 1.6 * u || w > 9 * u) { x = e; continue; } if (out.some((o) => a < o.x + o.w && e > o.x && y < o.y + o.h)) { x = e; continue; }
      const tall = Math.min(down(a + t, y), down(e - t, y), 5.5 * u); let hit = 0; for (let h = Math.round(1.6 * u); h <= tall; h++) { let n = 0; for (let q = a; q <= e; q++) if (near(q, y + h, 0, t)) n++; if (n > 0.93 * (w + 1)) { hit = h; break; } }
      if (hit && w < 3.4 * hit && w > 0.5 * hit) out.push({ x: a, y, w, h: hit }); x = e;
    }
  } return out;
}
/** Zusammenhängende dunkle Flächen mit Umriss { x, y, w, h, n } */
export function blobs(D, W, H, min) {
  const S = new Uint8Array(D); const out = []; for (let i = 0; i < S.length; i++) { if (!S[i]) continue; let x0 = W; let x1 = 0; let y0 = H; let y1 = 0; let n = 0; const todo = [i]; S[i] = 0; while (todo.length) { const k = todo.pop(); const x = k % W; const y = (k - x) / W; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const p = x + dx; const q = y + dy; if (p < 0 || q < 0 || p >= W || q >= H) continue; const j = q * W + p; if (S[j]) { S[j] = 0; todo.push(j); } } } if (y1 - y0 >= min || x1 - x0 >= min) out.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, n }); } return out;
}
const ring = (D, W, b) => { let hit = 0; const N = 48; for (let i = 0; i < N; i++) { const f = (i / N) * 2 * Math.PI; let ok = false; for (let r = 0.86; r <= 1.001 && !ok; r += 0.02) { const x = Math.round(b.x + (b.w - 1) * (0.5 + 0.5 * r * Math.cos(f))); const y = Math.round(b.y + (b.h - 1) * (0.5 + 0.5 * r * Math.sin(f))); ok = !!D[y * W + x]; } if (ok) hit++; } return hit >= N * 0.94; };
/** Kandidaten über einer Notenzeile [x, y, unit], in Bildpunkten der Seite */
export function candidates(bmp, [x, y, u], above = 0) {
  const X = Math.max(0, Math.round(x - 3 * u)); const Y = Math.max(0, Math.round(Math.max(y - 9 * u, above))); const W = bmp.width - X; const H = Math.round(y + 2.3 * u) - Y; const free = Math.round(y - 0.7 * u) - Y; if (H < 2 * u || W < 9 * u) return []; const D = ink(bmp, X, Y, W, H);
  const put = (b, kind) => ({ x: b.x + X, y: b.y + Y, w: b.w, h: b.h, kind, u }); const F = frames(D, W, H, u).filter((b) => b.y < y - Y - 1.2 * u); const inF = (b) => F.some((o) => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y); const B = blobs(D, W, H, 0.5 * u).filter((b) => !inF(b)); const C = B.filter((b) => b.w >= 2 * u && b.w <= 5.5 * u && b.h >= 2 * u && b.h <= 5.5 * u && Math.abs(b.w - b.h) < 0.35 * Math.max(b.w, b.h) && ring(D, W, b));
  const alone = (b) => !B.some((o) => o !== b && o.x < b.x + b.w + 1.4 * u && o.x + o.w > b.x - 1.4 * u && o.y < b.y + b.h && o.y + o.h > b.y);
  const A = B.filter((b) => b.h >= 1.25 * u && b.h <= 3.6 * u && b.w >= 0.3 * u && b.w <= 3.8 * u && b.y + b.h < free && !C.includes(b) && alone(b) && b.n > 0.12 * b.w * b.h);
  return [...F.map((b) => put(b, 'rahmen')), ...C.map((b) => put(b, 'kreis')), ...A.map((b) => put(b, 'frei'))];
}
/** Inhalt eines Kandidaten für die Texterkennung freistellen; signs: Zahl der Zeichen darin (fette Einzelbuchstaben liest Tesseract sonst doppelt) */
function crop(bmp, c) {
  const e = c.kind === 'rahmen' ? 0.3 * c.u : c.kind === 'kreis' ? 0.14 * c.w : -0.15 * c.u; const x = Math.round(c.x + e); const y = Math.round(c.y + e); const w = Math.round(c.w - 2 * e); const h = Math.round(c.h - 2 * e); if (w < 4 || h < 4) return null; const D = ink(bmp, x, y, w, h);
  const B = blobs(D, w, h, 0.45 * c.u).filter((b) => c.kind === 'frei' || b.h > 0.6 * c.u); if (!B.length) return null; const x0 = Math.min(...B.map((b) => b.x)); const x1 = Math.max(...B.map((b) => b.x + b.w)); const y0 = Math.min(...B.map((b) => b.y)); const y1 = Math.max(...B.map((b) => b.y + b.h)); if (y1 - y0 < 0.7 * c.u) return null;
  const k = Math.min(6, 44 / (y1 - y0)); const o = document.createElement('canvas'); o.width = Math.round((x1 - x0) * k) + 60; o.height = Math.round((y1 - y0) * k) + 60; const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); g.imageSmoothingQuality = 'high'; g.filter = 'grayscale(1) contrast(1.3)'; g.drawImage(bmp, x + x0, y + y0, x1 - x0, y1 - y0, 30, 30, o.width - 60, o.height - 60); o.signs = B.filter((b) => b.h > 0.5 * (y1 - y0)).length; return o;
}
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; const after = (t) => (/^\d+$/.test(t) ? String(+t + 1) : t.length > 1 && t[0] === t[1] ? AZ[AZ.indexOf(t[0]) + 1]?.repeat(t.length) : t === 'Z' ? 'AA' : AZ[AZ.indexOf(t) + 1]); const follows = (a, b) => { const n = after(a); return b === n || (b.length === 1 && b === after(n || '')); };
/**
 * Aus den Lesungen in Seitenreihenfolge die glaubwürdigen Abschnittszeichen auswählen.
 * reads: [{ kind, digits: [text, conf], letters: [text, conf] }]; liefert je Lesung den Namen oder null
 */
export function choose(reads) {
  const num = (r) => (/^[1-9]\d{0,2}$/.test(r.digits?.[0] || '') && r.kind !== 'frei' ? r.digits : null); const abc = (r) => (/^([A-Z])\1?$/.test(r.letters?.[0] || '') ? r.letters : null); const sum = (f) => reads.reduce((a, r) => a + (r.kind === 'frei' ? 0 : f(r)?.[1] || 0), 0); const D = sum(num); const A = sum(abc); const pick = D >= A && D > 0 ? num : abc; const names = reads.map((r) => pick(r) || null);
  // Frei stehende Buchstaben gelten nur als fortlaufende Reihe, gerahmte Zeichen auch einzeln, wenn sie sicher gelesen sind
  const good = names.map((n, i) => !!n && reads[i].kind !== 'frei' && n[1] >= 60); const chain = names.map(() => false); const idx = names.map((n, i) => (n ? i : -1)).filter((i) => i >= 0); let best = []; const run = []; idx.forEach((i, q) => { let b = []; for (let r = 0; r < q; r++) if (follows(names[idx[r]][0], names[i][0]) && run[r].length > b.length) b = run[r]; run[q] = [...b, i]; if (run[q].length > best.length) best = run[q]; }); if (best.length > 1) for (const i of best) chain[i] = true;
  const out = names.map((n, i) => (n && (chain[i] ? reads[i].kind !== 'frei' || best.length > 2 || good.some(Boolean) || n[0] === 'B' : good[i] && (best.length < 2 || !best.some((b) => names[b][0] === n[0]))) ? n[0] : null));
  // Unleserlicher Rahmen zwischen zwei passenden Nachbarn, etwa 31, ?, 33
  out.forEach((n, i) => { if (n || reads[i].kind === 'frei') return; const a = out.slice(0, i).filter(Boolean).pop(); const b = out.slice(i + 1).find(Boolean); if (a && b && after(after(a) || '') === b) out[i] = after(a); }); return out;
}
/** Takt zu einer waagrechten Stelle: Ein Abschnittszeichen steht am Taktstrich vor dem ersten Ton. bars: [{ mi, from, to }] Takte einer Zeile mit erstem und letztem Ton (ohne Angabe: null) */
export function barAt(bars, x, u) {
  let best = bars[0]?.mi; let cost = Infinity; bars.forEach((b, i) => {
    let lo; let hi; if (!i) { lo = -Infinity; hi = (b.from ?? bars.slice(1).find((q) => q.from !== null)?.from - 7 * u) + 0.8 * u; } else { const prev = bars.slice(0, i).reverse().find((q) => q.to !== null); const L = prev ? prev.to + 0.8 * u : -Infinity; if (b.from !== null) { hi = b.from + 0.8 * u; lo = bars[i - 1].to !== null ? L : b.from - 6 * u; } else { lo = L; const n = bars.slice(i + 1).find((q) => q.from !== null); hi = n ? n.from - 6 * u : Infinity; } }
    const d = x < lo ? lo - x : x > hi ? x - hi : 0; if (d < cost) { cost = d; best = b.mi; }
  }); return best;
}
/** Takte einer Zeile als Blöcke: Mehrtaktpausen sind auf dem Blatt ein Takt */
export function lineBars(score, lo, hi, page) {
  const at = (mi) => { const xs = score.parts.flatMap((p) => p.m[mi].v.flatMap((v) => v.ev.filter((e) => e.img?.[0] === page).map((e) => e.img[1]))); return xs.length ? { mi, from: Math.min(...xs), to: Math.max(...xs) } : { mi, from: null, to: null }; };
  const out = []; for (let mi = lo; mi <= hi; mi++) { const b = at(mi); if (b.from === null && out.length && out[out.length - 1].from === null) continue; out.push(b); } return out;
}
/** Mögliche Abschnittszeichen einer Seite lesen. rows: [{ bmp, box, above, bars }], t: textReader. Ergebnis für settle() */
export async function scanMarks(rows, t, late = () => false) {
  const all = []; for (const r of rows) { if (late()) break; for (const c of candidates(r.bmp, r.box, r.above).sort((a, b) => a.x - b.x)) { const i = crop(r.bmp, c); if (!i) continue; const word = async (only) => { const one = i.signs === 1; const w = (await t.words(i, only, one ? '10' : '8'))[0]; const s = w?.text.replace(/[^0-9A-Z]/g, ''); return s ? [one ? s[0] : s, w.conf] : null; }; all.push({ mi: barAt(r.bars, c.x + c.w / 2, c.u), kind: c.kind, digits: c.kind === 'frei' ? null : await word('0123456789'), letters: await word(AZ) }); } }
  return all;
}
/** Lesungen aller Seiten gemeinsam beurteilen: [{ mi, mark }] */
export function settle(all) { const names = choose(all); return all.map((a, i) => ({ mi: a.mi, mark: names[i] })).filter((a, i, l) => a.mark && l.findIndex((b) => b.mark && b.mi === a.mi) === i); }
