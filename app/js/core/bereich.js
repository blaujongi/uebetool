// Übeabschnitte ändern: Bereiche vergleichen, erweitern, zusammenführen
import { measureTicks } from './model.js'; import { endTick, sameSpan, tidySpan } from './stelle.js'; import { pieceName, rangeName, sectionLabel } from './naming.js';
const abs = (score, r) => { const L = measureTicks(score); let t = 0; let a = 0; let z = 0; for (let i = 0; i <= r.to; i++) { if (i === r.from) a = t + (r.fromAt || 0); if (i === r.to) z = t + endTick(score, i, r.toAt ?? null); t += L[i]; } return { a, z }; };
/** Überlappen sich zwei Bereiche oder schließen sie direkt aneinander an? Über eine Lücke in den Taktzahlen hinweg (anderes Foto) gilt es nicht. */
export function touching(score, x, y) { const A = abs(score, x); const B = abs(score, y); if (A.a < B.z - 2 && B.a < A.z - 2) return true; const [p, q] = A.a <= B.a ? [x, y] : [y, x]; const [P, Q] = A.a <= B.a ? [A, B] : [B, A]; if (Math.abs(P.z - Q.a) > 2) return false; const M = score.measures; return p.to === q.from || M[q.from].n === M[p.to].n + 1; }
/** Vom frühesten Anfang bis zum spätesten Ende */
export function union(score, x, y) { const A = abs(score, x); const B = abs(score, y); const a = A.a <= B.a ? x : y; const z = A.z >= B.z ? x : y; return tidySpan(score, { from: a.from, fromAt: a.fromAt ?? null, to: z.to, toAt: z.toAt ?? null }); }
/** Aktive Abschnitte, die sich um den Bereich r erweitern lassen: [{ s, span }] */
export const extendable = (piece, r) => (piece.sections || []).filter((s) => s.id && !s.archiv && !sameSpan(s, r) && s.to < piece.score.measures.length && touching(piece.score, s, r)).map((s) => ({ s, span: union(piece.score, s, r) })).filter((x) => !sameSpan(x.s, x.span));
/** Bereich eines Abschnitts ändern; ein Name aus Taktzahlen geht mit, ein eigener bleibt. Tempo, Hinweis und Verlauf bleiben. */
export function setSpan(piece, s, r) { const at = rangeName(piece.score, s.from, s.to, s); const auto = !s.name || sectionLabel(piece.score, { ...s, zeichen: false }).main === at; for (const k of ['fromAt', 'toAt']) delete s[k]; Object.assign(s, tidySpan(piece.score, r)); if (auto) s.name = pieceName(piece.score, s.from, s.to, s); return s; }
