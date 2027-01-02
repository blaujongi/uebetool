// Notentext auf Druckseiten: SVG der Notenzeichnung → Leinwand mit 300 Punkten je Zoll → PDF. Alles auf dem Gerät, ohne Server.
import { drawScore } from './ui/notation.js'; import { fullScore } from './core/choir.js'; import { Ink } from './ui/ink.js';
export const PAPER = { hoch: [210, 297], quer: [297, 210] }; const MARGIN = 12; const FOOT = 7; const DPI = 300;

/** Verteilt Notenzeilen auf Seiten. Eine Zeile wird nie geteilt. systems: [{ y, h }], H: Seitenhöhe in denselben Einheiten */
export function paginate(systems, H) { const out = []; systems.forEach((s, i) => { const top = i ? s.y : 0; const p = out[out.length - 1]; if (p && s.y + s.h - p.y <= H) p.h = s.y + s.h - p.y; else out.push({ y: top, h: s.y + s.h - top }); }); return out; }

/** Zeichnet das SVG der Notenzeichnung auf eine Leinwand (nur die dort vorkommenden Formen) */
function paint(svg, g) {
  const walk = (e, op) => {
    const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return; const o = op * (+cs.opacity || 0); if (o <= 0) return; const t = e.tagName;
    if (t === 'g' || t === 'svg') { for (const c of e.children) walk(c, o); return; }
    g.save(); g.globalAlpha = o; const fill = cs.fill !== 'none' && cs.fill; const stroke = cs.stroke !== 'none' && cs.stroke; g.lineWidth = parseFloat(cs.strokeWidth) || 1; g.lineCap = cs.strokeLinecap; g.lineJoin = cs.strokeLinejoin; if (cs.strokeDasharray !== 'none') g.setLineDash(cs.strokeDasharray.split(/[ ,]+/).map(parseFloat)); if (fill) g.fillStyle = fill; if (stroke) g.strokeStyle = stroke; const n = (k) => e[k].baseVal.value;
    if (t === 'text') { g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.textAlign = { middle: 'center', end: 'right' }[cs.textAnchor] || 'left'; g.textBaseline = 'alphabetic'; const x = +e.getAttribute('x') || 0; const y = +e.getAttribute('y') || 0; if (fill) g.fillText(e.textContent, x, y); if (stroke) g.strokeText(e.textContent, x, y); } else {
      let p; if (t === 'path') p = new Path2D(e.getAttribute('d') || ''); else if (t === 'rect') { p = new Path2D(); p.rect(n('x'), n('y'), n('width'), n('height')); } else if (t === 'circle') { p = new Path2D(); p.arc(n('cx'), n('cy'), n('r'), 0, 7); } else { g.restore(); return; }
      if (fill) g.fill(p); if (stroke) g.stroke(p);
    }
    g.restore();
  };
  walk(svg, 1);
}

/**
 * Bereitet die Seiten vor. o: { pi: 'alle' | 'einzeln' | Nummer, size: Prozent, paper: 'hoch' | 'quer', ink: bool }
 * Liefert { n, draw(i, dpi) → Leinwand, off() }. 'einzeln' druckt jede Stimme auf eigene Seiten.
 */
export async function preparePages(piece, o) {
  await document.fonts?.ready; const [pw, ph] = PAPER[o.paper] || PAPER.hoch; const mm = ((7 / 40) * o.size) / 100; const width = (pw - 2 * MARGIN) / mm; const H = (ph - 2 * MARGIN - FOOT) / mm; const host = document.createElement('div'); host.className = 'druck'; document.body.append(host); const pages = [];
  const score = piece.score; const jobs = o.pi === 'alle' ? [[fullScore(score), 0, 'alle', '']] : o.pi === 'einzeln' ? score.parts.map((p, i) => [score, i, i, p.name]) : [[score, +o.pi || 0, +o.pi || 0, score.parts.length > 1 ? score.parts[+o.pi || 0].name : '']];
  for (const [s, pi, key, name] of jobs) { const box = document.createElement('div'); host.append(box); const res = drawScore(box, s, { pi, width: width + 2, scale: 1, head: true }); if (o.ink) { const k = new Ink({ svg: res.svg, target: box, toLocal: res.toLocal, strokes: piece.ink.score, onchange() {}, res, piece, pi: key, state: {} }); box.querySelectorAll('.inkflag').forEach((e) => e.remove()); void k; } const L = paginate(res.systems, H); L.forEach((p, i) => pages.push({ ...p, svg: res.svg, w: res.width, name, no: i + 1, of: L.length })); }
  const draw = (i, dpi = DPI) => {
    const p = pages[i]; const k = dpi / 25.4; const c = document.createElement('canvas'); c.width = Math.round(pw * k); c.height = Math.round(ph * k); const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); const u = Math.min((pw - 2 * MARGIN) / p.w, (ph - 2 * MARGIN - FOOT) / p.h, mm * 1.05) * k;
    g.save(); g.beginPath(); const over = p.y ? 0 : MARGIN * k * 0.5; g.rect(0, MARGIN * k - over, c.width, p.h * u + over + 1); g.clip(); g.translate(MARGIN * k, MARGIN * k - p.y * u); g.scale(u, u); paint(p.svg, g); g.restore();
    const foot = [score.title, p.name, p.of > 1 ? `Seite ${p.no} von ${p.of}` : ''].filter(Boolean).join(' · '); if (p.no > 1 || p.name) { g.fillStyle = '#444'; g.font = `${3 * k}px Academico, serif`; g.textAlign = 'center'; g.fillText(foot, c.width / 2, c.height - MARGIN * k * 0.8); } return c;
  };
  return { n: pages.length, draw, off: () => host.remove(), size: [pw, ph] };
}

const deflate = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
const latin = (t) => new TextEncoder().encode(t); const hex = (t) => '<FEFF' + [...Array(t.length).keys()].map((i) => t.charCodeAt(i).toString(16).padStart(4, '0')).join('') + '>';
/** Baut aus den Seiten eine PDF-Datei. color: Stiftfarben erhalten, sonst Graustufen */
export async function makePdf(job, { title = '', color = false, step } = {}) {
  const [pw, ph] = job.size; const pt = (x) => ((x * 72) / 25.4).toFixed(2); const parts = []; const at = []; let len = 0; const add = (x) => { const u = typeof x === 'string' ? latin(x) : x; parts.push(u); len += u.length; }; const obj = (n, head, body) => { at[n] = len; add(`${n} 0 obj\n${head}\n`); if (body) { add('stream\n'); add(body); add('\nendstream\n'); } add('endobj\n'); };
  add('%PDF-1.4\n%\u00e4\u00f6\u00fc\n'); obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); const kids = [];
  for (let i = 0; i < job.n; i++) {
    step?.(i + 1, job.n); await new Promise((r) => setTimeout(r)); const c = job.draw(i); const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height); const N = c.width * c.height; const ch = color ? 3 : 1; const px = new Uint8Array(N * ch); for (let k = 0, j = 0; k < N; k++, j += 4) if (color) { px[k * 3] = data[j]; px[k * 3 + 1] = data[j + 1]; px[k * 3 + 2] = data[j + 2]; } else px[k] = (data[j] * 77 + data[j + 1] * 151 + data[j + 2] * 28) >> 8;
    const z = await deflate(px); const n = 4 + i * 3; kids.push(`${n} 0 R`); const cmd = latin(`q ${pt(pw)} 0 0 ${pt(ph)} 0 0 cm /B Do Q`);
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(pw)} ${pt(ph)}] /Resources << /XObject << /B ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`); obj(n + 1, `<< /Length ${cmd.length} >>`, cmd); obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /Device${color ? 'RGB' : 'Gray'} /BitsPerComponent 8 /Filter /FlateDecode /Length ${z.length} >>`, z); c.width = c.height = 0;
  }
  obj(2, `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${job.n} >>`); obj(3, `<< /Title ${hex(title)} /Producer (Uebetool) >>`); const x = len; const count = 4 + job.n * 3; add(`xref\n0 ${count}\n0000000000 65535 f \n${at.slice(1).map((v) => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${x}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
