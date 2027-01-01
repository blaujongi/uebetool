// Lage einer Notenseite: erkennt, ob ein Foto auf der Seite oder auf dem Kopf steht
/** Graustufenbild um q Vierteldrehungen im Uhrzeigersinn drehen */
export function turnGray({ g, w, h }, q) { q = ((q % 4) + 4) % 4; if (!q) return { g, w, h }; const o = new Uint8Array(g.length); const W = q % 2 ? h : w; const H = q % 2 ? w : h; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = q === 1 ? h - 1 - y : q === 2 ? w - 1 - x : y; const Y = q === 1 ? x : q === 2 ? h - 1 - y : w - 1 - x; o[Y * W + X] = g[y * w + x]; } return { g: o, w: W, h: H }; }
/** Dunkelheit gegen die Umgebung (0 bis 255), unabhängig von Schatten und Papierfarbe */
function ink({ g, w, h }) { const R = Math.max(6, Math.round(Math.max(w, h) / 90)); const S = new Float64Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r += g[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + r; } } const d = new Uint8Array(w * h); for (let y = 0; y < h; y++) { const a = Math.max(0, y - R); const b = Math.min(h, y + R + 1); for (let x = 0; x < w; x++) { const l = Math.max(0, x - R); const r = Math.min(w, x + R + 1); const m = (S[b * (w + 1) + r] - S[a * (w + 1) + r] - S[b * (w + 1) + l] + S[a * (w + 1) + l]) / ((b - a) * (r - l)); const v = m - g[y * w + x]; d[y * w + x] = v > 0 ? Math.min(255, (v * 255) / Math.max(60, m)) : 0; } } return { d, w, h }; }
/** Notenzeilen suchen: fünf gleich weit entfernte Linien, von einer Startspalte nach beiden Seiten verfolgt */
export function findStaves({ d, w, h }) {
  const LOW = 0.22; const all = []; const near = (y, x, l, k) => l.some((s) => x >= s.from && x <= s.to && Math.abs(y - s.y[Math.round((x - s.from) / s.step)]) < s.s * k); const B = Math.max(12, Math.round(w / 70));
  // Je Streifen von B Spalten: mittlere Schwärze jeder Bildzeile, einmal mit Spielraum von einem Punkt (für die Linien), einmal ohne (für die Zwischenräume)
  const strips = new Map(); const strip = (x) => { let q = strips.get(x); if (!q) { const line = new Float32Array(h); const raw = new Float32Array(h); for (let y = 1; y < h - 1; y++) { let a = 0; let b = 0; const i = y * w + x; for (let k = i; k < i + B; k++) { const v = d[k]; b += v; a += Math.max(v, d[k - w], d[k + w]); } line[y] = a / B; raw[y] = b / B; } strips.set(x, (q = { line, raw })); } return q; };
  // Schwärze der fünf Linien minus der vier Zwischenräume
  const score = (x, y, s) => { const { line, raw } = strip(x); let lo = 255; let sum = 0; for (let l = -2; l <= 2; l++) { const q = Math.round(y + l * s); if (q < 1 || q >= h - 1) return 0; const v = line[q]; if (v < 9) return 0; lo = Math.min(lo, v); sum += v; } let gap = 0; const Z = s > 7 ? [0.32, 0.5, 0.68] : [0.5]; for (let l = -2; l < 2; l++) { let m = 0; for (const z of Z) m = Math.max(m, (Math.min(z, 1 - z) * s > 3.5 ? line : raw)[Math.round(y + (l + z) * s)]); gap += m; } return Math.min(lo * 1.6, sum / 5) - gap / 4; };
  for (const f of [0.5, 0.35, 0.65, 0.22, 0.78]) { const x0 = Math.round((w * f) / B) * B;
    const hits = []; for (let s = 4; s <= Math.max(w, h) / 45; s += s < 8 ? 0.25 : 0.5) for (let y = Math.ceil(2 * s) + 1; y < h - 2 * s - 1; y++) { const v = score(x0, y, s); if (v > 28) hits.push([v, y, s]); }
    hits.sort((a, b) => b[0] - a[0]);
    for (const [v, y, s] of hits) { if (near(y, x0, all, 0.6)) continue; if (all.length > 90) break;
      let sum = v; const walk = (dir) => { const l = []; let at = y; let z = s; let miss = 0; for (let x = x0 + dir * B; x >= 0 && x + B <= w; x += dir * B) { let best = [0, at, z]; for (const u of [0, -0.25, 0.25]) for (let e = -2; e <= 2; e++) { const q = score(x, at + e * 0.75, z + u) - Math.abs(e) * 0.5 - Math.abs(u) * 8; if (q > best[0]) best = [q, at + e * 0.75, z + u]; } if (best[0] < Math.max(9, v * LOW)) { if (++miss > 3) break; } else { miss = 0; sum += best[0]; at = best[1]; if (Math.abs(best[2] - s) < s * 0.2) z = best[2]; } l.push(at); } return l.slice(0, l.length - Math.min(miss, l.length)); };
      const L = walk(-1); const R = walk(1); const n = L.length + R.length + 1; if (n * B < 14 * s) continue; all.push({ s, v: sum / n, sum, step: B, from: x0 - L.length * B, to: x0 + R.length * B + B, y: [...L.reverse(), y, ...R] }); } }
  // Gegen Hilfslinien: Die fünf Linien, die über die ganze Zeile am deutlichsten sind, gewinnen
  const out = []; for (const s of all.sort((a, b) => b.sum - a.sum)) { if (![0.25, 0.5, 0.75].some((f) => { const i = Math.round((s.y.length - 1) * f); return near(s.y[i], s.from + i * B, out, 5.6); }) && !out.some((o) => near(o.y[o.y.length >> 1], o.from + (o.y.length >> 1) * B, [s], 5.6))) out.push(s); }
  const med = out.map((s) => s.s).sort((a, b) => a - b)[out.length >> 1]; return out.filter((s) => s.s > med * 0.6 && s.s < med * 1.6);
}
/** Wie viel Druck (Schlüssel, Vorzeichen) steht am Anfang und am Ende der Zeile? */
function ends({ d, w, h }, S) {
  const { s } = S; const yAt = (x) => S.y[Math.max(0, Math.min(S.y.length - 1, Math.round((x - S.from) / S.step)))]; const col = (x) => { const y = yAt(x); let n = 0; let k = 0; for (let t = -3.2; t <= 3.2; t += 0.1) { const r = Math.abs(t - Math.round(t)); if (Math.abs(t) < 2.3 && r < 0.24) continue; const q = Math.round(y + t * s); if (q < 0 || q >= h || x < 0 || x >= w) continue; n += d[q * w + x] > 60 ? 1 : 0; k++; } return k ? n / k : 0; };
  const edge = (x, dir) => { let e = x; for (let i = 0; i < 2.5 * s; i++) { let on = 0; const p = x + dir * (i - s); if (p < 1 || p >= w - 1) continue; const y = yAt(p); for (let l = -2; l <= 2; l++) { const q = Math.round(y + l * s); if (q > 0 && q < h - 1 && Math.max(d[q * w + p], d[(q - 1) * w + p], d[(q + 1) * w + p]) > 40) on++; } if (on >= 4) e = p; } return e; };
  const sum = (x, dir) => { let t = 0; let n = 0; for (let i = Math.round(0.7 * s); i < 4 * s; i++) { t += col(x + dir * i); n++; } return t / n; };
  const [L, R] = [edge(S.from, -1), edge(S.to, 1)];
  return [sum(L, 1), sum(R, -1)];
}
/** Liefert die nötige Drehung einer Seite. pic: { g, w, h } Graustufen, längere Seite etwa 1600 Punkte
 * @returns {{turn: number, sure: number, staves: number, off: number[]}} turn: nötige Vierteldrehungen im Uhrzeigersinn, sure: 0 bis 1, staves: gefundene Notenzeilen, off: links und rechts abgeschnittene Zeilen */
export function findTurn(pic, log = null) {
  const view = (q) => { const p = ink(turnGray(pic, q)); const l = findStaves(p); return { p, l, n: l.reduce((a, s) => a + (s.to - s.from) / s.s, 0) }; }; const a = view(0); const clear = a.l.filter((s) => s.to - s.from > 40 * s.s).length > 2; const b = clear ? { n: 0, l: [] } : view(1); const side = b.n > a.n * 1.5; const v = side ? b : a; if (!v.l.length) return { off: [0, 0], turn: 0, sure: 0, staves: 0 };
  let vote = 0; let all = 0; const best = Math.max(...v.l.map((s) => s.v)); const long = Math.max(...v.l.map((s) => (s.to - s.from) / s.s));
  for (const s of v.l) { const [l, r] = ends(v.p, s); log?.(s, l, r); const good = s.v > best * 0.4 && (s.to - s.from) / s.s > long * 0.5; const k = Math.min(1, (s.to - s.from) / s.s / 30) * (good ? 1 : 0.2); vote += k * Math.max(-1, Math.min(1, Math.log((l + 0.03) / (r + 0.03)))); all += k; }
  vote /= Math.max(all, 2.5);
  // Notenzeilen, die bis an den Bildrand laufen: Dort fehlen Noten
  const top = Math.max(...v.l.map((s) => s.v)); const edge = (f) => v.l.filter((s) => s.v > top * 0.45 && (s.to - s.from) / s.s > 25 && f(s)).length; const off = [edge((s) => s.from < s.step * 1.5), edge((s) => s.to > v.p.w - s.step * 1.5)]; if (vote < 0) off.reverse();
  return { off, turn: (side ? 1 : 0) + (vote < 0 ? 2 : 0), sure: Math.min(1, Math.abs(vote) * 2.2), staves: v.l.length, side: side ? b.n / (a.n + b.n) : a.n / (a.n + b.n) };
}
/** Lage einer Leinwand oder eines Bilds */
export function turnOf(c) { const k = Math.min(1, 1600 / Math.max(c.width, c.height)); const w = Math.round(c.width * k); const h = Math.round(c.height * k); const t = document.createElement('canvas'); t.width = w; t.height = h; const x = t.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; const g = new Uint8Array(w * h); for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8; return findTurn({ g, w, h }); }
/** Bild um q Vierteldrehungen im Uhrzeigersinn drehen, höchstens max Punkte an der längeren Seite */
export function turned(src, q, max = 5200) { q = ((q % 4) + 4) % 4; const k = Math.min(1, max / Math.max(src.width, src.height)); const w = Math.round(src.width * k); const h = Math.round(src.height * k); const c = document.createElement('canvas'); c.width = q % 2 ? h : w; c.height = q % 2 ? w : h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.translate(c.width / 2, c.height / 2); g.rotate((q * Math.PI) / 2); g.drawImage(src, -w / 2, -h / 2, w, h); return c; }
