// Metronom-Logik ohne Ton und Oberfläche: Takte, Gruppen, Rhythmusbausteine, Sequenzen
import { PPQ } from './model.js';
/** Betonungsstufen: 3 = stark (hoher Ton), 2 = normal (tiefer Ton), 1 = leise, 0 = stumm */
export const LEVELS = ['stumm', 'leise', 'normal', 'betont'];
/** Rhythmusbausteine für einen Schlag. s: Raster mit 0/1, d: Notenbild in Sechzehnteln (negativ = Pause), t: Triolenzahl, k: einfach, dot: für punktierte Schläge */
export const BLOCKS = [
  { id: 'viertel', name: 'Viertel', s: [1], d: [4], k: 1 }, { id: 'achtel', name: 'Achtel', s: [1, 1], d: [2, 2], k: 1 }, { id: 'triole', name: 'Triole', s: [1, 1, 1], d: [2, 2, 2], t: 3, k: 1 }, { id: 'sechzehntel', name: 'Sechzehntel', s: [1, 1, 1, 1], d: [1, 1, 1, 1], k: 1 },
  { id: 'a2s', name: 'Achtel + 2 Sechzehntel', s: [1, 0, 1, 1], d: [2, 1, 1] }, { id: '2sa', name: '2 Sechzehntel + Achtel', s: [1, 1, 1, 0], d: [1, 1, 2] }, { id: 'synk', name: 'Synkope', s: [1, 1, 0, 1], d: [1, 2, 1] }, { id: 'punkt', name: 'Punktierte Achtel + Sechzehntel', s: [1, 0, 0, 1], d: [3, 1] }, { id: 'lomb', name: 'Sechzehntel + punktierte Achtel', s: [1, 1, 0, 0], d: [1, 3] },
  { id: 'off', name: 'Nachschlag', s: [0, 1], d: [-2, 2] }, { id: 'swing', name: 'Swing-Achtel', s: [1, 0, 1], d: [4, 2], t: 3 }, { id: 'tri12', name: 'Triole kurz-lang', s: [1, 1, 0], d: [2, 4], t: 3 }, { id: 'tri23', name: 'Triole mit Pause vorn', s: [0, 1, 1], d: [-2, 2, 2], t: 3 }, { id: 'quint', name: 'Quintole', s: [1, 1, 1, 1, 1], d: [1, 1, 1, 1, 1], t: 5 }, { id: 'sext', name: 'Sextole', s: [1, 1, 1, 1, 1, 1], d: [1, 1, 1, 1, 1, 1], t: 6 },
];
/** Bausteine für Schläge aus drei Einheiten (6/8, 9/8, 12/8) */
export const BLOCKS3 = [
  { id: 'p1', name: 'Punktierte Viertel', s: [1], d: [6], k: 1 }, { id: 'p3', name: 'Drei Achtel', s: [1, 1, 1], d: [2, 2, 2], k: 1 }, { id: 'p6', name: 'Sechs Sechzehntel', s: [1, 1, 1, 1, 1, 1], d: [1, 1, 1, 1, 1, 1], k: 1 }, { id: 'p21', name: 'Viertel + Achtel', s: [1, 0, 1], d: [4, 2], k: 1 },
  { id: 'p12', name: 'Achtel + Viertel', s: [1, 1, 0], d: [2, 4] }, { id: 'psic', name: 'Siciliano', s: [1, 0, 0, 1, 1, 0], d: [3, 1, 2] }, { id: 'p23', name: 'Pause + 2 Achtel', s: [0, 1, 1], d: [-2, 2, 2] }, { id: 'pduo', name: 'Duole', s: [1, 1], d: [2, 2], t: 2 }, { id: 'pquart', name: 'Quartole', s: [1, 1, 1, 1], d: [2, 2, 2, 2], t: 4 },
];
export const blocksFor = (len) => (len === 3 ? BLOCKS3 : BLOCKS);
export const blockOf = (pat, len) => blocksFor(len).find((b) => b.s.length === pat.length && b.s.every((v, i) => v === pat[i])) || null;

/** Mögliche Gruppierungen einer Taktart; die erste ist die übliche */
export function groupings(b, bt) {
  const single = Array(b).fill(1); const out = []; if (bt >= 8 && b > 3) {
    const rec = (left, acc) => { if (!left) { out.push(acc); return; } if (out.length > 40) return; for (const g of [2, 3]) if (g <= left) rec(left - g, [...acc, g]); }; rec(b, []); const even3 = b % 3 === 0; out.sort((x, y) => (even3 ? y.every((v) => v === 3) - x.every((v) => v === 3) : 0) || x.length - y.length); out.splice(8); out.push(single); return out;
  }
  out.push(single); if (bt === 4 && b % 2 === 0) out.push(Array(b / 2).fill(2)); return out;
}
export const newPart = (b = 4, bt = 4, o = {}) => normalize({ b, bt, rep: 1, tempo: 'gleich', ...o });
/** Ergänzt fehlende Angaben und passt Längen an die Taktart an */
export function normalize(p) {
  p.b = Math.max(1, Math.min(32, Math.round(p.b) || 4)); p.bt = [1, 2, 4, 8, 16].includes(+p.bt) ? +p.bt : 4; if (!p.grp || p.grp.reduce((a, x) => a + x, 0) !== p.b) { p.grp = groupings(p.b, p.bt)[0]; p.lv = null; }
  const n = p.grp.length; if (!p.lv || p.lv.length !== n) p.lv = p.grp.map((_, i) => (i ? 2 : 3)); const old = p.pat?.length ? p.pat : [[1]]; p.pat = p.grp.map((_, i) => old[i] || [...old[old.length - 1]]); p.rep = Math.max(1, Math.min(99, Math.round(p.rep) || 1)); p.tempo ??= 'gleich'; return p;
}
/** Setzt die Taktart neu und behält einen einheitlichen Rhythmus bei */
export function setTime(p, b, bt, grp) { delete p.free; const pat = p.pat?.[0]; p.b = b; p.bt = bt; const was3 = p.grp?.[0] === 3; p.grp = grp ? [...grp] : null; p.lv = null; normalize(p); const is3 = p.grp[0] === 3; p.pat = p.grp.map(() => (was3 === is3 && pat ? [...pat] : [1])); return p; }
/** Ohne Takt: jeder Schlag ist ein eigener Takt, alle Klicks klingen gleich */
export function setFree(p) { setTime(p, 1, 4); p.free = true; p.lv = [2]; return p; }
const unit = (p) => (PPQ * 4) / p.bt;
/** Schlaglänge für die Tempoangabe in Vierteln; bei ungleichen Gruppen die kürzere */
export const beatQ = (p) => (Math.min(...p.grp) * unit(p)) / PPQ;
export const beatName = (p) => ({ 0.25: 'Sechzehntel', 0.5: 'Achtel', 0.75: 'punktierte Achtel', 1: 'Viertel', 1.5: 'punktierte Viertel', 2: 'Halbe', 3: 'punktierte Halbe', 4: 'Ganze' }[beatQ(p)] || 'Schläge');
export function quarterTempo(parts, i, bpm) { const p = parts[i]; if (typeof p.tempo === 'number') return p.tempo * beatQ(p); if (p.tempo === 'schlag') return bpm * beatQ(p); return bpm * beatQ(parts[0]); }
/** Alle Klicks eines Takts: {on, lv, beat, k} in Ticks */
export function barHits(p, { poly = 0 } = {}) {
  const u = unit(p); const hits = []; const beats = []; let t = 0; p.grp.forEach((g, i) => { const len = g * u; const lv = p.lv[i]; beats.push({ on: t, len, lv }); const s = p.pat[i]; s.forEach((v, k) => { if (!v || !lv) return; hits.push({ on: t + (len * k) / s.length, lv: p.free ? 2 : k ? (v > 1 ? 2 : 1) : lv, beat: i, k }); }); t += len; });
  if (poly > 1) for (let k = 0; k < poly; k++) hits.push({ on: (t * k) / poly, lv: 2, poly: true, k }); hits.sort((a, b) => a.on - b.on); return { len: t, beats, hits };
}
export const TEMPO_WORDS = [[0, 'Grave'], [40, 'Largo'], [60, 'Larghetto'], [66, 'Adagio'], [76, 'Andante'], [108, 'Moderato'], [120, 'Allegro'], [168, 'Presto'], [200, 'Prestissimo']];
export const tempoWord = (b) => TEMPO_WORDS.filter(([v]) => b >= v).pop()[1];
/** Schnelleingabe wie „2x4/4 3/4 6/8“ */
export function parseSequence(text) {
  const tok = text.trim().toLowerCase().replace(/[×*]/g, 'x').replace(/\s*x\s*/g, 'x').split(/[\s,;+|]+/).filter(Boolean); if (!tok.length) throw new Error('Bitte mindestens einen Takt eingeben, zum Beispiel 2x4/4 3/4.');
  return tok.map((x) => { const m = /^(?:(\d+)x)?(\d+)\/(\d+)$/.exec(x); if (!m || ![1, 2, 4, 8, 16].includes(+m[3]) || +m[2] < 1 || +m[2] > 32) throw new Error(`„${x}“ verstehe ich nicht. Beispiel: 2x4/4 3/4 6/8`); return newPart(+m[2], +m[3], { rep: +(m[1] || 1) }); });
}
export const sequenceText = (parts) => parts.map((p) => `${p.rep > 1 ? p.rep + 'x' : ''}${p.b}/${p.bt}`).join(' ');
