// Gedruckte Abschnittszeichen (Ziffern oder Buchstaben im Kasten) als Eingabe statt Taktzahlen, und mehrfach vorkommende Taktzahlen
import { parseSections } from './sections.js'; import { contexts } from './model.js'; import { partial, sameSpan } from './stelle.js';
/** Alle Zeichen mit ihrem Bereich bis vor das nächste: [{ name, from, to }] */
export function signs(score) { const M = score.measures; const at = M.flatMap((m, i) => (m.mark ? [i] : [])); return at.map((from, k) => ({ name: String(M[from].mark), from, to: (at[k + 1] ?? M.length) - 1 })); }
/** „Abschnitt 3–5“, wenn der Bereich genau von einem Zeichen bis vor ein späteres reicht, sonst '' */
export function signName(score, r) { if (partial(r)) return ''; const L = signs(score); const a = L.find((x) => x.from === r.from); const z = L.find((x) => x.to === r.to); return !a || !z ? '' : a === z ? `Abschnitt ${a.name}` : `Abschnitt ${a.name}–${z.name}`; }
/** Beginnt die Zählung neu (neuer Satz), gibt es Taktzahlen oder Zeichen mehrfach: Stücke mit je einer Zählung */
export function runs(score) { const M = score.measures; const out = []; let seen = new Set(); M.forEach((m, i) => { const k = m.mark && String(m.mark).toUpperCase(); if (!i || (m.n && M[i - 1].n && m.n <= M[i - 1].n) || (k && seen.has(k))) { out.push({ lo: i, hi: i }); seen = new Set(); } if (k) seen.add(k); out[out.length - 1].hi = i; }); return out; }
const OTHER = /zeile|system|reihe|seite|strich|auftakt|letzt|erst|\d\s*\/\s*\d|\d\.\s/i; const SIGN = /abschnitt|buchstabe|ziffer|teil|(^|[\s-])[a-z]\d?(?=$|[\s-])/i;
/** Alle Bereiche, die gemeint sein können: mehr als einer, wenn die Taktzahl oder das Zeichen mehrfach vorkommt */
export function readings(text, score, rows = null) {
  const all = parseSections(text, score, rows); const one = all.length === 1 && !all[0].error ? all[0] : null; const R = runs(score); if (R.length < 2 || OTHER.test(text) || (SIGN.test(text) && !score.measures.some((m) => m.mark))) return { hit: one, error: all[0]?.error || '', options: [] };
  const C = contexts(score, score.parts[0]); const found = [];
  for (const { lo, hi } of R) {
    const M = score.measures.slice(lo, hi + 1); M[0] = { ...M[0], time: C[lo].time }; const q = { ...score, firstNumber: M[0].n, measures: M, parts: score.parts.map((p) => ({ ...p, m: p.m.slice(lo, hi + 1) })) }; let L; try { L = parseSections(text, q); } catch { continue; }
    if (L.length === 1 && !L[0].error) { const r = { ...L[0], from: L[0].from + lo, to: L[0].to + lo }; if (!found.some((x) => sameSpan(x, r))) found.push(r); }
  }
  // Nennt der Text keine feste Stelle („Anfang bis Ende“), gilt das ganze Stück
  if (!/\d|abschnitt|buchstabe|ziffer/i.test(text) && !SIGN.test(text) && one) return { hit: one, error: '', options: [] }; if (one && !found.some((x) => x.from === one.from)) found.unshift(one); const starts = new Set(found.map((x) => x.from)); if (starts.size < 2) return { hit: one || found[0] || null, error: all[0]?.error || '', options: [] }; return { hit: null, error: '', options: found.sort((a, b) => a.from - b.from) };
}
/** Eingabe im Feld „Abschnittszeichen“: bloße Zahlen und Buchstaben sind Zeichen, keine Takte */
export const asSigns = (t) => (/takt|zeile|seite/i.test(t) ? t : t.replace(/\s*[-–]\s*/g, ' bis ').replace(/^(\s*(?:(?:von|vom|ab|bis)\s+)?)(?!\s*(?:abschnitt|ziffer|buchstabe|von\b|vom\b|ab\b|bis\b|anfang|start|ende))(?=[a-z\d])/i, '$1Abschnitt ').replace(/(\bbis\s+(?:zu\s+)?)(?=(?:\d+|[a-z]\d?)(?:$|[\s,]))/gi, '$1Abschnitt '));
