// Vergleichstöne zum Klangvergleich (klingend): wenige für den einfachen Modus, der ganze Tonumfang für den Expertenmodus. reg: 0 tief, 1 mittel, 2 hoch
/** Klarinette notiert g, g′, d″, c‴: tiefe Lage, Kehltöne und Clarinregister (beide mittlere Lage), hohe Lage */
const FEW = { klarinette: [[53, 0], [65, 1], [72, 1], [82, 2]] };
/** Vorgabe Michael: f, c′, a′, f″, c‴, f‴. Instrumente, die das nicht erreichen, bekommen sechs Töne über ihren eigenen Umfang, ohne die äußersten Grenztöne. */
const ALL = [53, 60, 69, 77, 84, 89];
const FULL = {
  klarinette: [51, 58, 67, 75, 82, 87], // notiert genau f, c′, a′, f″, c‴, f‴
  oboe: [58, 65, 69, 77, 84, 89], floete: [60, 67, 74, 81, 88, 93], fagott: [34, 41, 48, 55, 62, 69],
  altsax: [49, 56, 61, 68, 73, 80], tenorsax: [44, 51, 56, 63, 68, 75], // notiert b, f′, b′, f″, b″, f‴
  trompete: [53, 58, 65, 70, 77, 82], posaune: [41, 46, 53, 58, 65, 70], tenorhorn: [41, 46, 53, 58, 65, 70], horn: [41, 48, 53, 60, 69, 77], tuba: [29, 36, 41, 48, 53, 60],
  gesang: [48, 52, 57, 62, 65, 69], klavier: [24, 36, 48, 60, 72, 96],
};
const spread = (list) => list.map((midi, i) => ({ midi, reg: Math.min(2, Math.floor((i * 3) / list.length)) }));
/** Beim Saiteninstrument die leeren Saiten, sonst je Lage ein Ton */
export function defaultTones(id, profile, strings) {
  if (strings) return spread([...strings].sort((a, b) => a - b)); const base = profile?.base || id; if (FEW[base]) return FEW[base].map(([midi, reg]) => ({ midi, reg }));
  const t = profile?.test; return t ? [t.tief, t.mittel, t.hoch].map((x, reg) => ({ midi: x[0], reg })) : [60, 69, 77].map((midi, reg) => ({ midi, reg }));
}
/** Ganzer Tonumfang: sechs Töne; beim Saiteninstrument bleiben es die leeren Saiten */
export function fullTones(id, profile, strings) {
  if (strings) return defaultTones(id, profile, strings); if (!profile) return spread(ALL); const [lo, hi] = profile.range || [28, 96]; const L = FULL[profile.base || id]; if (L && L[0] >= lo && L[5] <= hi) return spread(L);
  // Eigenes Instrument: gleichmäßig über den eingetragenen Umfang, oben und unten etwas Abstand
  const edge = Math.min(2, Math.floor((hi - lo) / 10)); return spread([...new Set(Array.from({ length: 6 }, (_, i) => Math.round(lo + edge + ((hi - lo - 2 * edge) * i) / 5)))]);
}
/** Gleiche Töne in gleicher Lage, unabhängig von der Reihenfolge */
export const sameTones = (a, b) => { const k = (l) => l.map((t) => `${t.midi}:${t.reg}`).sort().join(); return k(a) === k(b); };
