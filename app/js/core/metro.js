// Metronom-Logik ohne Ton und Oberfläche: Takte, Gruppen, Rhythmusbausteine, Sequenzen
import { PPQ } from './model.js';
/** Betonungsstufen: 3 = stark (hoher Ton), 2 = normal (tiefer Ton), 1 = leise, 0 = stumm */
export const LEVELS = ['stumm', 'leise', 'normal', 'betont'];
/** Rhythmusbausteine für einen Schlag. s: Raster mit 0/1, d: Notenbild in Sechzehnteln (negativ = Pause), t: Triolenzahl, k: einfach, dot: für punktierte Schläge */
export const BLOCKS = [
  { id: 'viertel', name: 'Viertel', s: [1], d: [4], k: 1 }, { id: 'achtel', name: 'Achtel', s: [1, 1], d: [2, 2], k: 1 }, { id: 'triole', name: 'Triole', s: [1, 1, 1], d: [2, 2, 2], t: 3, k: 1 }, { id: 'sechzehntel', name: 'Sechzehntel', s: [1, 1, 1, 1], d: [1, 1, 1, 1], k: 1 },
  { id: 'a2s', name: 'Achtel + 2 Sechzehntel', s: [1, 0, 1, 1], d: [2, 1, 1] }, { id: '2sa', name: '2 Sechzehntel + Achtel', s: [1, 1, 1, 0], d: [1, 1, 2] }, { id: 'synk', name: 'Synkope', s: [1, 1, 0, 1], d: [1, 2, 1] }, { id: 'punkt', name: 'Punktierte Achtel + Sechzehntel', s: [1, 0, 0, 1], d: [3, 1] }, { id: 'lomb', name: 'Sechzehntel + punktierte Achtel', s: [1, 1, 0, 0], d: [1, 3] },
  { id: 'off', name: 'Nachschlag', s: [0, 1], d: [-2, 2] }, { id: 'swing', name: 'Swing-Achtel', s: [1, 0, 1], d: [4, 2], t: 3 }, { id: 'tri12', name: 'Triole kurz-lang', s: [1, 1, 0], d: [2, 4], t: 3 }, { id: 'tri23', name: 'Triole mit Pause vorn', s: [0, 1, 1], d: [-2, 2, 2], t: 3 }, { id: 'quint', name: 'Quintole', s: [1, 1, 1, 1, 1], d: [1, 1, 1, 1, 1], t: 5 }, { id: 'sext', name: 'Sextole', s: [1, 1, 1, 1, 1, 1], d: [1, 1, 1, 1, 1, 1], t: 6 }, { id: 'sexta', name: 'Sextole mit Achtel vorn', s: [1, 0, 1, 1, 1, 1], d: [2, 1, 1, 1, 1], t: 6 }, { id: 'sexte', name: 'Sextole mit Achtel hinten', s: [1, 1, 1, 1, 1, 0], d: [1, 1, 1, 1, 2], t: 6 },
];
/** Bausteine für Schläge aus drei Einheiten (6/8, 9/8, 12/8) */
export const BLOCKS3 = [
  { id: 'p1', name: 'Punktierte Viertel', s: [1], d: [6], k: 1 }, { id: 'p3', name: 'Drei Achtel', s: [1, 1, 1], d: [2, 2, 2], k: 1 }, { id: 'p6', name: 'Sechs Sechzehntel', s: [1, 1, 1, 1, 1, 1], d: [1, 1, 1, 1, 1, 1], k: 1 }, { id: 'p21', name: 'Viertel + Achtel', s: [1, 0, 1], d: [4, 2], k: 1 },
  { id: 'p12', name: 'Achtel + Viertel', s: [1, 1, 0], d: [2, 4] }, { id: 'psic', name: 'Siciliano', s: [1, 0, 0, 1, 1, 0], d: [3, 1, 2] }, { id: 'p23', name: 'Pause + 2 Achtel', s: [0, 1, 1], d: [-2, 2, 2] }, { id: 'pduo', name: 'Duole', s: [1, 1], d: [2, 2], t: 2 }, { id: 'pquart', name: 'Quartole', s: [1, 1, 1, 1], d: [2, 2, 2, 2], t: 4 },
];
/** Nur bei Schlägen aus Halben: Sechzehntel */
const EIGHT = { id: 'acht', name: 'Sechzehntel', s: Array(8).fill(1), d: Array(8).fill(1) };
const NAMES = ['Vierundsechzigstel', 'Zweiunddreißigstel', 'Sechzehntel', 'Achtel', 'Viertel', 'Halbe', 'Ganze'];
/** Bausteine in anderen Notenwerten: up 1 = doppelt so lang (Schlag ist eine Halbe), −1 = halb so lang. Was sich nicht als Note darstellen lässt, entfällt */
const shifted = (list, up) => (up ? list.filter((b) => b.d.every((v) => up > 0 || v % 2 === 0) && !(up < 0 && /^(off|swing|tri\d)/.test(b.id))).map((b) => ({ ...b, d: b.d.map((v) => v * 2 ** up), name: b.name.replace(/Sechzehntel|Achtel|Viertel/g, (n) => NAMES[NAMES.indexOf(n) + up]) })).concat(up > 0 && list === BLOCKS ? EIGHT : []) : list);
const SHIFT = new Map(); export const blocksFor = (len, q = len === 3 ? 1.5 : 1) => { const list = len === 3 ? BLOCKS3 : BLOCKS; const up = Math.sign(Math.round(Math.log2(q / (len === 3 ? 1.5 : 1)))); const key = (len === 3 ? 'd' : 'z') + up; if (!SHIFT.has(key)) SHIFT.set(key, shifted(list, up)); return SHIFT.get(key); };
/** Rhythmen für ungleiche Gruppen wie 2+2+3: Hier zählt die gemeinsame Unterteilung, nicht der einzelne Schlag */
export const STYLES = { teile: (g) => Array(g).fill(1), gruppen: () => [1], halbe: (g) => Array(2 * g).fill(1) };
export const isMixed = (p) => p.grp.some((g) => g !== p.grp[0]);
/** Takt mit Unterteilung: Gruppen aus Achteln oder kleineren Werten */
export const isGrouped = (p) => p.bt >= 8 && p.grp.some((g) => g > 1);
export const styleOf = (p) => Object.keys(STYLES).find((k) => p.pat.every((s, i) => s.join() === STYLES[k](p.grp[i]).join())) || null;
export const setStyle = (p, k) => { p.pat = p.grp.map(STYLES[k]); return p; };
/** 5/4, 6/4 und 7/4 werden in Vierteln geschlagen; die Gruppen zeigt die Betonung */
const ACCENTS = { 5: [[3, 2], [2, 3]], 6: [[3, 3], [2, 2, 2]], 7: [[4, 3], [3, 4], [2, 2, 3], [3, 2, 2]] };
export const accentGroups = (b, bt) => (bt === 4 && ACCENTS[b]) || [];
export const accentLevels = (g) => g.flatMap((n, i) => Array.from({ length: n }, (_, k) => (k ? 1 : i ? 2 : 3)));
export const accentOf = (p) => (p.grp.every((g) => g === 1) && accentGroups(p.b, p.bt).find((g) => accentLevels(g).join() === p.lv.join())) || null;
export const blockOf = (pat, len) => (len === 3 ? BLOCKS3 : [...BLOCKS, EIGHT]).find((b) => b.s.length === pat.length && b.s.every((v, i) => v === pat[i])) || null;

/** Alle Schläge des Takts haben denselben Rhythmus */
export const isUniform = (p) => p.pat.every((s, i) => p.grp[i] === p.grp[0] && s.join() === p.pat[0].join());
/** Notenbild zu einem Raster, für len Einheiten und q Viertel je Schlag. null, wenn es sich nicht einfach darstellen lässt */
export function picture(s, len, q = len === 3 ? 1.5 : 1) {
  const f = q / (len === 3 ? 1.5 : 1); const [unit, t] = (len === 3 ? { 1: [6], 2: [2, 2], 3: [2], 4: [2, 4], 6: [1] } : { 1: [4], 2: [2], 3: [2, 3], 4: [1], 5: [1, 5], 6: [1, 6], 7: [1, 7] })[s.length] || []; if (!s.some(Boolean)) return null;
  // Längere Schläge wie eine Halbe aus zwei verschiedenen Vierteln: beide Hälften nebeneinander
  if (!unit) { if (len === 3 || q < 2 || s.length % 2) return null; const parts = [s.slice(0, s.length / 2), s.slice(s.length / 2)].map(shorten).map((x) => (x.some(Boolean) ? picture(x, 1, q / 2) : q === 2 ? { d: [-4] } : null)); return parts.every(Boolean) ? { parts } : null; }
  const d = []; s.forEach((v, i) => { if (v || !i) d.push(v ? 1 : -1); else d[d.length - 1] += Math.sign(d[d.length - 1]); }); const out = d.map((v) => v * unit * f); return out.every((v) => (v < 0 ? [-1, -2] : [1, 2, 3, 4, 6, 8, 12]).includes(v)) ? { d: out, t } : null;
}

/** Kürzt ein Raster auf die kleinste Teilung mit denselben Einsätzen */
export const shorten = (s) => { for (let n = 1; n < s.length; n++) { const k = s.length / n; if (Number.isInteger(k) && s.every((v, i) => !v || i % k === 0)) return s.filter((_, i) => i % k === 0); } return [...s]; };
const stretch = (s, n) => Array.from({ length: n }, (_, i) => (i % (n / s.length) ? 0 : s[i / (n / s.length)]));
/** Rhythmus auf Schläge der r-fachen Länge umrechnen (r = 2: aus Vierteln werden Halbe), so dass dieselben Noten klingen. Schläge ohne Unterteilung bleiben ohne Unterteilung */
export function recut(pats, r, count) {
  const get = (i) => pats[i % pats.length]; if (pats.every((s) => s.length === 1 && s[0])) return Array.from({ length: count }, () => [...pats[0]]);
  return Array.from({ length: count }, (_, i) => { if (r >= 1) { const g = Array.from({ length: r }, (_, k) => get(i * r + k)); const n = g.map((s) => s.length).reduce((a, b) => { let [x, y] = [a, b]; while (y) [x, y] = [y, x % y]; return (a * b) / x; }); return shorten(g.flatMap((s) => stretch(s, n))); } const m = 1 / r; const s = get(Math.floor(i / m)); const f = stretch(s, s.length * m); return shorten(f.slice((i % m) * s.length, ((i % m) + 1) * s.length)); });
}
/** Punktierte Schläge zählen wie der einfache Wert, denn beim Wechsel zwischen 4/4 und 6/8 bleibt der Schlag gleich schnell */
const plainQ = (q) => (Number.isInteger(Math.log2(q)) ? q : q / 1.5);
/** Womit die Tempozahl beim Wechsel des Schlags malzunehmen ist: Viertel = 160 wird Halbe = 80 */
export const tempoFactor = (from, to) => plainQ(from) / plainQ(to);

/** Temposteigerung in Stufen: Zahl der Stufen, Takte und Sekunden bis zum Ziel. beats: Schläge je Takt */
export function rampPlan({ bpm, to, step, every, beats }) { const n = Math.ceil(Math.abs(to - bpm) / step); let sec = 0; for (let i = 0; i < n; i++) sec += (every * beats * 60) / (bpm + Math.sign(to - bpm) * step * i); return { n, bars: n * every, sec }; }

/** Tempofolge in Sprüngen, zum Beispiel +20 −15: 40 60 45 65 50 … Sobald das Zieltempo erreicht ist, endet die Folge genau dort */
export const JUMPS = [[10, 5], [15, 10], [20, 15]];
export function jumpSteps(from, to, up, down) { const l = [from]; let v = from; while (v < to && l.length < 400) { v += up; if (v >= to) { l.push(to); break; } l.push(v); v -= down; l.push(v); } return l; }

/** Ein ganzer Takt zum Merken: Taktart, Zählweise, Betonung und Rhythmus, ohne Tempo */
export const barOf = (p) => structuredClone({ b: p.b, bt: p.bt, grp: p.grp, lv: p.lv, pat: p.pat });
export const sameBar = (a, b) => JSON.stringify(barOf(a)) === JSON.stringify(barOf(b));
/** Namensvorschlag aus Taktart und Rhythmus, etwa „2/4 Sextole, Sechzehntel“ */
export function barName(p, own = []) {
  const one = (s, g) => { const b = blockOf(s, g); return (b && blocksFor(g, (g * 4) / p.bt).find((x) => x.id === b.id)?.name) || own.find((o) => o.s.join() === s.join())?.name || 'eigener Rhythmus'; };
  const style = isGrouped(p) && isMixed(p) && styleOf(p); const names = p.pat.map((s, i) => one(s, p.grp[i])); const what = style ? p.grp.join('+') : isUniform(p) ? names[0] : names.length > 4 ? 'gemischt' : names.join(', '); return `${p.b}/${p.bt} ${what}`;
}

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
  const n = p.grp.length; if (!p.lv || p.lv.length !== n) { const g = n === p.b && accentGroups(p.b, p.bt)[0]; p.lv = g ? accentLevels(g) : p.grp.map((_, i) => (i ? 2 : 3)); } if (!p.pat?.length) p.pat = p.grp.map(isGrouped(p) ? STYLES.teile : STYLES.gruppen); const old = p.pat; p.pat = p.grp.map((_, i) => old[i] || [...old[old.length - 1]]); p.rep = Math.max(1, Math.min(99, Math.round(p.rep) || 1)); p.tempo ??= 'gleich'; return p;
}
/** Setzt die Taktart neu und behält einen passenden Rhythmus bei. Gruppen wie 3+3 oder 2+2+3 erklingen zuerst in ihrer Unterteilung */
export function setTime(p, b, bt, grp) {
  delete p.free; const pats = p.pat; const was = p.grp && p.pat?.length ? { len: p.grp[0], q: beatQ(p), mixed: isMixed(p), grouped: isGrouped(p), style: styleOf(p) } : null; p.b = b; p.bt = bt; p.grp = grp ? [...grp] : null; p.lv = null; p.pat = null; normalize(p); if (!was) return p;
  if (isGrouped(p) !== was.grouped) return p; if (was.grouped && was.style) return setStyle(p, was.style); if (!was.mixed && !isMixed(p) && (was.len === 3) === (p.grp[0] === 3)) p.pat = recut(pats, beatQ(p) / was.q, p.grp.length); return p;
}
/** Einstellungen aus Versionen vor 0.7.3: ungleiche Gruppen klangen dort nur als einzelne, verschieden lange Schläge */
export function upgrade(p) { if (isMixed(p) && p.pat.every((s) => s.join() === p.pat[0].join())) setStyle(p, 'teile'); if (accentGroups(p.b, p.bt).length && p.grp.length === p.b && p.lv.every((v, i) => v === (i ? 2 : 3))) p.lv = null; return normalize(p); }
/** Ohne Takt: jeder Schlag ist ein eigener Takt, alle Klicks klingen gleich */
export function setFree(p) { setTime(p, 1, 4); p.free = true; p.lv = [2]; return p; }
const unit = (p) => (PPQ * 4) / p.bt;
/** Schlaglänge für die Tempoangabe in Vierteln; bei ungleichen Gruppen die kürzere */
export const beatQ = (p) => (Math.min(...p.grp) * unit(p)) / PPQ;
export const beatName = (p) => ({ 0.25: 'Sechzehntel', 0.5: 'Achtel', 0.75: 'punktierte Achtel', 1: 'Viertel', 1.5: 'punktierte Viertel', 2: 'Halbe', 3: 'punktierte Halbe', 4: 'Ganze' }[beatQ(p)] || 'Schläge');
/** Kurzzeichen des Schlags für „♩ = 90“ */
export const beatSign = (p) => ({ 0.5: '♪', 0.75: '♪.', 1: '♩', 1.5: '♩.' }[beatQ(p)] || beatName(p));
/** Grenzen: Haupttempo (Abschnitt 1) und eigenes Tempo eines späteren Abschnitts */
export const MAIN = [20, 300]; export const OWN = [10, 400]; const lim = (v, [a, b]) => Math.max(a, Math.min(b, v));
/** Vierteltempo eines Abschnitts. Ein eigenes Tempo (tempo in Schlägen, gesetzt bei Haupttempo base) folgt dem Haupttempo im gleichen Verhältnis */
export function quarterTempo(parts, i, bpm) { const p = parts[i]; if (typeof p.tempo === 'number') return lim(p.tempo * (bpm / (p.base || bpm)), OWN) * beatQ(p); if (p.tempo === 'schlag') return bpm * beatQ(p); return bpm * beatQ(parts[0]); }
/** Tempo in Schlägen dieses Abschnitts */
export const beatTempo = (parts, i, bpm) => quarterTempo(parts, i, bpm) / beatQ(parts[i]);
/** Vierteltempo an der Stelle x (0 bis 1) des Abschnitts; mit glide gleitet es zum Tempo des nächsten, nach dem letzten kommt wieder der erste */
export function tempoAt(parts, i, bpm, x) { const q = quarterTempo(parts, i, bpm); return parts[i].glide && x > 0 ? q + (quarterTempo(parts, (i + 1) % parts.length, bpm) - q) * Math.min(1, x) : q; }
/** Setzt das Tempo genau eines Abschnitts und gibt das Haupttempo zurück. Beim ersten Abschnitt behalten die eigenen Tempi der anderen ihren Wert */
export function setPartTempo(parts, i, v, bpm) { if (i) { parts[i].tempo = lim(v, OWN); parts[i].base = bpm; return bpm; } const main = lim(v, MAIN); parts.forEach((p, k) => { if (typeof p.tempo === 'number') { p.tempo = beatTempo(parts, k, bpm); p.base = main; } }); return main; }
/** Ändert die Reihenfolge oder löscht Abschnitte (f), ohne dass sich ihr Tempo ändert. Gibt das Haupttempo zurück */
export function rearrange(parts, bpm, f) {
  if (parts.every((p) => p.tempo === 'gleich')) { f(); return bpm; } const q = new Map(parts.map((p, i) => [p, quarterTempo(parts, i, bpm)])); f(); const first = parts[0]; if (first.tempo === 'gleich' && Math.abs(q.get(first) - bpm * beatQ(first)) < 0.01) return bpm;
  const main = lim(Math.round(q.get(first) / beatQ(first)), MAIN); const near = q.get(first); for (const p of parts) { if (p === first || Math.abs(q.get(p) - near) < 0.01) { p.tempo = 'gleich'; delete p.base; } else { p.tempo = q.get(p) / beatQ(p); p.base = main; } } return main;
}
/** Alle Klicks eines Takts: {on, lv, beat, k} in Ticks */
export function barHits(p, { poly = 0 } = {}) {
  const u = unit(p); const hits = []; const beats = []; let t = 0; p.grp.forEach((g, i) => { const len = g * u; const lv = p.lv[i]; beats.push({ on: t, len, lv }); const s = p.pat[i]; s.forEach((v, k) => { if (!v || !lv) return; hits.push({ on: t + (len * k) / s.length, lv: p.free ? 2 : k ? (v > 1 ? 2 : 1) : lv, beat: i, k }); }); t += len; });
  if (poly > 1) for (let k = 0; k < poly; k++) hits.push({ on: (t * k) / poly, lv: 2, poly: true, k }); hits.sort((a, b) => a.on - b.on); return { len: t, beats, hits };
}
export const TEMPO_WORDS = [[0, 'Grave'], [40, 'Largo'], [60, 'Larghetto'], [66, 'Adagio'], [76, 'Andante'], [108, 'Moderato'], [120, 'Allegro'], [168, 'Presto'], [200, 'Prestissimo']];
export const tempoWord = (b) => TEMPO_WORDS.filter(([v]) => b >= v).pop()[1];
/** Schnelleingabe wie „2x4/4 3/4 6/8“, mit Tempo „2x4/4@90 3/4@120“. Ohne Angabe gilt das Tempo davor weiter, „>“ dahinter gleitet zum nächsten. Gibt {parts, bpm} zurück */
export function readSequence(text, bpm = 80) {
  const tok = text.trim().toLowerCase().replace(/[×*]/g, 'x').replace(/\s*x\s*/g, 'x').replace(/\s*[@=]\s*/g, '@').replace(/(@\d+),(\d)(?!\d*[x/])/g, '$1.$2').replace(/\s+>/g, '>').split(/[\s,;+|]+/).filter(Boolean); if (!tok.length) throw new Error('Bitte mindestens einen Takt eingeben, zum Beispiel 2x4/4 3/4.');
  let main = bpm; let q = null; const parts = [];
  tok.forEach((x, i) => {
    const m = /^(?:(\d+)x)?(\d+)\/(\d+)(?:@(\d+(?:\.\d+)?))?(>)?$/.exec(x); if (!m || ![1, 2, 4, 8, 16].includes(+m[3]) || +m[2] < 1 || +m[2] > 32) throw new Error(`„${x}“ verstehe ich nicht. Beispiel: 2x4/4 3/4 6/8 oder mit Tempo 4/4@90 3/4@120`); const p = newPart(+m[2], +m[3], { rep: +(m[1] || 1) }); if (m[5]) p.glide = true; const [lo, hi] = i ? OWN : MAIN;
    if (m[4] && (+m[4] < lo || +m[4] > hi)) throw new Error(`Tempo ${m[4]} geht nicht. Möglich sind ${lo} bis ${hi}.`); if (!i) { if (m[4]) main = +m[4]; q = main * beatQ(p); } else if (m[4]) q = +m[4] * beatQ(p); if (i && Math.abs(q - main * beatQ(parts[0])) > 0.01) { p.tempo = lim(q / beatQ(p), OWN); p.base = main; } parts.push(p);
  }); return { parts, bpm: main };
}
export const parseSequence = (text) => readSequence(text).parts;
const plain = (v) => String(Math.round(v * 10) / 10);
/** Gegenstück zur Schnelleingabe. Mit bpm stehen Tempi dabei, sobald sich das Tempo irgendwo ändert */
export function sequenceText(parts, bpm) {
  const q = bpm ? parts.map((_, i) => quarterTempo(parts, i, bpm)) : []; const mixed = q.some((v) => Math.abs(v - q[0]) > 0.01); return parts.map((p, i) => `${p.rep > 1 ? p.rep + 'x' : ''}${p.b}/${p.bt}${mixed && (!i || Math.abs(q[i] - q[i - 1]) > 0.01) ? '@' + plain(q[i] / beatQ(p)) : ''}${p.glide && bpm ? '>' : ''}`).join(' ');
}
