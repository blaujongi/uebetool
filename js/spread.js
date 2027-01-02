// Doppelseiten: findet den Bundsteg zwischen zwei nebeneinander fotografierten Notenseiten und teilt das Bild
/**
 * Sucht die Lücke in den Notenlinien nahe der Bildmitte.
 * @param {Uint8Array|Uint8ClampedArray} g Graustufen, Breite w, Höhe h (etwa 1400 Punkte breit)
 * @returns {{at: number, lean: number}|null} at: Teilungsstelle in halber Höhe als Anteil der Breite, lean: Schräge des Bundstegs (Punkte nach rechts je Punkt nach unten)
 */
export function findGutter(g, w, h) {
  const R = Math.max(18, Math.round(w / 60)); const V = 6; const top = [null, null]; const med = (col, a, b) => { const s = [...col.slice(Math.round(a * w), Math.round(b * w))].sort((p, q) => p - q); return s[s.length >> 1]; };
  // Schief gehaltene Kamera: das Bild in mehreren Neigungen prüfen und je Hälfte die mit den meisten durchgehenden Notenlinien nehmen
  for (const tilt of [0, 0.03, -0.03, 0.06, -0.06, 0.09, -0.09]) {
    const drop = Int32Array.from({ length: w }, (_, x) => Math.round(tilt * (x - w / 2))); const at = (x, y) => { const q = y + drop[x]; return q < 0 || q >= h ? 255 : g[q * w + x]; };
    const col = new Float64Array(w); const sum = new Float64Array(w); for (let y = -V; y < V; y++) for (let x = 0; x < w; x++) sum[x] += at(x, y);
    // Notenlinie: deutlich dunkler als das Papier darüber und darunter, in einem langen waagrechten Stück
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) sum[x] += at(x, y + V); const lean = Math.round(-tilt * (y - h / 2));
      let run = 0; for (let x = 0; x <= w; x++) { if (x < w && at(x, y) < sum[x] / (2 * V + 1) - 10) run++; else { if (run >= R && run < w * 0.62) for (let k = Math.max(0, x - run - lean); k < Math.min(w, x - lean); k++) col[k]++; run = 0; } }
      for (let x = 0; x < w; x++) sum[x] -= at(x, y - V);
    }
    const half = [med(col, 0.12, 0.4), med(col, 0.6, 0.88)]; top.forEach((t, i) => { if (!t || half[i] > t.low * 1.05) top[i] = { low: half[i], col, tilt }; });
  }
  const [a, b] = top; const low = Math.min(a.low, b.low); const tilt = (a.tilt + b.tilt) / 2; const col = a.col.map((v, x) => Math.max(v, b.col[x])); if (low < 4) return null;
  let best = [0, 0]; let from = -1; for (let x = Math.round(w * 0.33); x <= w * 0.67; x++) { if (col[x] <= low * 0.25) { if (from < 0) from = x; if (x - from > best[1] - best[0]) best = [from, x]; } else from = -1; }
  return best[1] - best[0] > w * 0.012 ? { at: (best[0] + best[1]) / 2 / w, lean: tilt ? -tilt : 0 } : null;
}
/** Bundsteg einer Leinwand oder eines Bilds */
export function gutterOf(c) { const w = 1400; const h = Math.round((c.height / c.width) * w); const t = document.createElement('canvas'); t.width = w; t.height = h; const x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; const g = new Uint8Array(w * h); for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8; return findGutter(g, w, h); }
/** Bild so drehen, dass der Bundsteg senkrecht steht */
function upright(src, { at, lean }) { if (!lean) return src; const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.translate(at * c.width, c.height / 2); g.rotate(Math.atan(lean)); g.drawImage(src, -at * c.width, -c.height / 2); return c; }
export const jpeg = (c) => new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
/** Zeichnet einen Ausschnitt (Anteile a bis b der Breite) mit höchstens max Punkten an der längeren Seite */
export function part(src, a = 0, b = 1, max = 2600) { const sw = src.width * (b - a); const k = Math.min(1, max / Math.max(sw, src.height)); const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(src.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, src.width * a, 0, sw, src.height, 0, 0, c.width, c.height); return c; }
/** Bild als eine oder zwei Seiten: [Blob] oder [links, rechts]. cut: Bundsteg, null = nicht teilen */
export async function toPages(src, cut = gutterOf(src)) { if (!cut) return [await jpeg(part(src))]; const c = upright(src, cut); return [await jpeg(part(c, 0, cut.at)), await jpeg(part(c, cut.at, 1))]; }
