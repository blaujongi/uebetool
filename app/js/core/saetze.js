// Sätze innerhalb eines Werks: Abschnitte aus dem ganzen Stück und einzelne Fotos unter derselben Überschrift. Nur die Anordnung, an Noten und Abschnitten ändert sich nichts.
import { rangeName, sectionLabel } from './naming.js';
const tidy = (t) => String(t || '').replace(/\s+/g, ' ').trim(); const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export const normName = (t) => tidy(t).toLocaleLowerCase('de').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** „3. Tuileries“, „3 Tuileries“, „Nr. 3“, „III. Largo“ → { nr, name }; ohne Nummer null */
export function readSatz(text) {
  const t = tidy(text); let m = /^(nr\.?|no\.?|satz|bild|teil)?\s*(\d{1,2})(?![\p{L}\d])\s*([.:)]?)\s*(.*)$/iu.exec(t); let nr = m && +m[2];
  if (!m) { m = /^(nr\.?|satz)?\s*(XI{0,2}|IX|IV|V?I{1,3}|V|X)\s*([.:)])\s*(.*)$/u.exec(t); nr = m && ROM.indexOf(m[2]) + 1; } if (!m || !nr) return null;
  const name = m[4].replace(/^[.:–—-]\s*/, ''); if (name ? !/^\p{L}/u.test(name) || (!m[3] && !m[1] && !/^\p{Lu}/u.test(name)) || /^(takte?|zeilen?|seiten?|mal|min)\b/i.test(name) : !m[1]) return null; return { nr, name: name || (m[1] ? `${m[1].replace(/\.?$/, '').replace(/^n[ro]$/i, 'Nr.')}` : '') };
}
const given = (t) => (t ? readSatz(t) || { nr: null, name: tidy(t) } : null);
/** Eigener Name eines Abschnitts, sonst '' */
export const ownName = (score, s) => { const l = sectionLabel(score, { ...s, zeichen: false }).main; return l === rangeName(score, s.from, s.to, s) ? '' : l; };
export const satzText = (x) => (!x.nr ? x.name : /^(satz|bild|teil)$/i.test(x.name) ? `${x.nr}. ${x.name}` : /^nr\.$/i.test(x.name) || !x.name ? `Nr. ${x.nr}` : `${x.nr}. ${x.name}`);
/** Nennen die Abschnitte eines Stücks mehrere Sätze, ist es das ganze Stück und steht in keinem einzelnen Satz, auch wenn es selbst einem zugeordnet ist */
export const mixed = (p, L = p.sections.filter((x) => x.id && !x.archiv)) => new Set(L.map((s) => (s.satz === '' ? null : s.satz ? given(s.satz) : readSatz(ownName(p.score, s)))).filter(Boolean).map((x) => x.nr || normName(x.name))).size > 1;
/**
 * Werk ordnen. Liefert { frei: [Stücke ohne Satz], saetze: [{ key, nr, label, teile: [Stücke], stellen: [{ p, s }] }] }; saetze ist leer, wenn es nichts zu ordnen gibt.
 * p.satz und s.satz: fehlt = nach dem Namen, '' = kein Satz, sonst der Satz von Hand.
 */
export function arrangeWork(items, live = (p) => p.sections.filter((x) => x.id && !x.archiv)) {
  const S = []; const names = new Map(); const at = (x) => { const n = normName(x.name); let e = S.find((y) => (x.nr && y.nr ? y.nr === x.nr : n && y.names.has(n))); if (!e) S.push(e = { nr: x.nr, names: new Set(), teile: [], stellen: [] }); e.nr ||= x.nr; if (n) e.names.add(n); const k = e; if (!names.has(k)) names.set(k, []); if (x.name) names.get(k).push(x.name); return e; };
  const of = (own, auto) => (own === '' ? null : own ? given(own) : auto); const frei = []; const late = [];
  for (const p of items) { const x = mixed(p, live(p)) ? null : of(p.satz, items.length > 1 && tidy(p.score.subtitle) ? readSatz(p.score.subtitle) || { nr: null, name: tidy(p.score.subtitle) } : null); if (x) at(x).teile.push(p); else frei.push(p); for (const s of live(p)) { const own = ownName(p.score, s); const y = of(s.satz, readSatz(own)); if (y && !(x && at(y) === at(x))) at(y).stellen.push({ p, s }); else if (!x && s.satz !== '' && own) late.push({ p, s, n: normName(own) }); } }
  for (const { p, s, n } of late) S.find((y) => y.names.has(n))?.stellen.push({ p, s });
  const best = (l) => { const c = new Map(); l.forEach((n) => c.set(n, (c.get(n) || 0) + 1)); return [...c].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0]?.[0] || ''; };
  const first = (e) => Math.min(...e.teile.map((p) => p.score.measures?.[0]?.n || 1), ...e.stellen.map(({ p, s }) => p.score.measures[s.from]?.n || 1));
  const saetze = S.filter((e) => e.teile.length || e.stellen.length).map((e) => ({ key: e.nr ? `n${e.nr}` : normName(best(names.get(e))), nr: e.nr, label: satzText({ nr: e.nr, name: best(names.get(e)) }), teile: e.teile, stellen: e.stellen.sort((a, b) => a.s.from - b.s.from || a.s.to - b.s.to) }));
  return { frei, saetze: saetze.sort((a, b) => (a.nr || 99) - (b.nr || 99) || first(a) - first(b)) };
}
/**
 * Satz für einen Bereich ohne Satz vorschlagen, nur wenn er eindeutig ist. known: [{ from, to, label }] im selben Stück, segs: erster Takt jedes Satzes laut Schlussstrichen.
 * Eindeutig heißt: davor und danach steht derselbe Satz, oder zwischen denselben Schlussstrichen ist nur ein Satz bekannt.
 */
export function guessSatz(known, x, segs = [0], end = Infinity) {
  const K = [...known].sort((a, b) => a.from - b.from); const a = K.filter((k) => k.from <= x.from).pop(); const b = K.find((k) => k.from >= x.from); if (a && b && a.label === b.label) return a.label;
  if (segs.length < 2) return ''; const lo = segs.filter((s) => s <= x.from).pop() ?? 0; const hi = segs.find((s) => s > x.from) ?? end; if (x.to >= hi) return ''; const L = new Set(K.filter((k) => k.from >= lo && k.to < hi).map((k) => k.label)); return L.size === 1 ? [...L][0] : '';
}
