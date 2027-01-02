// Liest Überschrift, Komponist und Tempoangabe aus dem Kopf eines Notenfotos (Tesseract, vollständig auf dem Gerät).
// Die Ergebnisse sind Vorschläge und werden vor dem Speichern gezeigt.
const TEMPO = /^(allegr|andant|moderat|adagi|larg|prest|vivac|lent|maestos|marcia|marsch|tempo|langsam|schnell|lebhaft|mäßig|mässig|ruhig|swing|ballad|gemütlich|gehend|flott|feierlich|grav|con |animat|cantabile)/i;
const MARK = { grave: 40, largo: 50, lento: 54, adagio: 66, andante: 76, andantino: 84, moderato: 96, allegretto: 108, allegro: 126, vivace: 152, presto: 176 };
/** Wörter zu Zeilen und bei großen Lücken zu getrennten Abschnitten zusammenfassen */
export function segments(words) {
  const ok = words.filter((w) => w.conf >= 50 && /[\p{L}\d=]/u.test(w.text) && w.h > 6).sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2)); const rows = [];
  for (const w of ok) { const r = rows.find((x) => Math.abs(x.c - (w.y + w.h / 2)) < Math.max(x.h, w.h) * 0.5); if (r) { r.w.push(w); r.h = Math.max(r.h, w.h); } else rows.push({ c: w.y + w.h / 2, h: w.h, w: [w] }); }
  return rows.flatMap((r) => { const out = []; let cur = null; for (const w of r.w.sort((a, b) => a.x - b.x)) { if (!cur || w.x - (cur.x + cur.w) > Math.max(w.h, cur.h) * 2) out.push(cur = { x: w.x, y: w.y, w: w.w, h: w.h, t: w.text, conf: w.conf, n: 1 }); else { cur.t += ' ' + w.text; cur.w = w.x + w.w - cur.x; cur.h = Math.max(cur.h, w.h); cur.conf = Math.min(cur.conf, w.conf); cur.n++; } } return out; });
}
/** Ordnet Abschnitte zu. W: Bildbreite */
export function interpret(segs, W) {
  const out = {}; const rest = []; const clean = (t) => t.replace(/^[\s|_.,;:~*'"-]+|[\s|_;:~*'"-]+$/gu, '').trim();
  for (const s of segs) {
    const t = clean(s.t); if (t.length < 2) continue; const eq = /[=≈]\s*(?:ca\.?\s*)?(\d{2,3})\b/.exec(t); const word = TEMPO.test(t);
    if (!out.tempo && (eq || (word && s.x < W * 0.5))) { const name = word ? clean(t.replace(/(^|\s)[([]?\S{0,3}\s*[=≈].*$/, '').replace(/[=≈].*$/, '')) : ''; const known = Object.entries(MARK).filter(([k]) => name.toLowerCase().startsWith(k)).sort((a, b) => b[0].length - a[0].length)[0]; const per = eq ? +eq[1] : known?.[1]; if (per >= 20 && per <= 300) { out.tempo = { per, unit: 4, dot: 0, text: name, bpm: per, ...(eq ? {} : { approx: true }) }; continue; } if (word) continue; }
    if (/\p{L}{2}/u.test(t)) rest.push({ ...s, t });
  }
  const mid = rest.filter((s) => Math.abs(s.x + s.w / 2 - W / 2) < W * 0.2 && s.conf >= 60).sort((a, b) => b.h - a.h)[0]; if (mid) out.title = mid.t;
  const sub = mid && rest.filter((s) => s !== mid && s.y > mid.y + mid.h * 0.5 && s.h < mid.h && s.conf >= 70 && s.t.length > 3 && Math.abs(s.x + s.w / 2 - W / 2) < W * 0.12).sort((a, b) => a.y - b.y)[0]; if (sub) out.subtitle = sub.t;
  const who = rest.filter((s) => s !== mid && s !== sub && s.x + s.w / 2 > W * 0.66 && s.t.length > 3).sort((a, b) => a.y - b.y)[0]; if (who) out.composer = who.t.replace(/^(musik|komponist|composed by|music by|komp\.?|von|by)\s*:?\s+/i, ''); return out;
}
/** Texterkennung starten. words(Leinwand, erlaubte Zeichen) liefert Wörter mit Lage und Sicherheit */
export async function textReader() {
  const T = (await import(new URL('../omr/tess/tesseract.esm.min.js', import.meta.url).href)).default; const base = new URL('../omr/tess/', import.meta.url).href;
  const w = await T.createWorker('deu', 1, { workerPath: base + 'worker.min.js', corePath: base + 'tesseract-core-simd-lstm.wasm.js', langPath: base.slice(0, -1), workerBlobURL: false, cacheMethod: 'none', gzip: true });
  return { words: async (c, only = '', mode = '11') => { await w.setParameters({ tessedit_pageseg_mode: mode, tessedit_char_whitelist: only }); const { data } = await w.recognize(c, {}, { blocks: true }); return (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words))).map((q) => ({ text: q.text, conf: q.confidence, x: q.bbox.x0, y: q.bbox.y0, w: q.bbox.x1 - q.bbox.x0, h: q.bbox.y1 - q.bbox.y0 })); }, end: () => w.terminate() };
}
/** blob: Seitenbild; yMax: Oberkante der ersten Notenzeile in Bildpunkten */
export async function readHeading(blob, yMax) {
  const bmp = await createImageBitmap(blob); const H = Math.round(Math.min(bmp.height, Math.max(80, yMax))); const k = Math.min(1.6, 2200 / bmp.width); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(H * k); const g = c.getContext('2d'); g.filter = 'grayscale(1) contrast(1.25)'; g.drawImage(bmp, 0, 0, bmp.width, H, 0, 0, c.width, c.height); bmp.close();
  const t = await textReader(); try { return interpret(segments(await t.words(c)), c.width); } finally { await t.end(); }
}
