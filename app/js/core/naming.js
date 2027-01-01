// Einheitliche Bezeichnung der Übestücke: Titel. Untertitel (Vorname NACHNAME), Takt x - y
import { beatName } from './stelle.js'; import { signName } from './zeichen.js';
const SMALL = /^(von|vom|van|de|den|der|del|della|di|da|du|la|le|zu|zur|zum|ten|ter|y|e|und)$/i;
const NONE = /^(trad\.?|traditional|traditionell|volkslied|volksweise|anonym(us)?|unbekannt|überliefert)\b/i;
const tidy = (t) => String(t || '').replace(/\s+/g, ' ').trim();
/** „Ludwig van Beethoven“, „Beethoven, Ludwig van“ und „L. v. Beethoven (1770-1827)“ → „Ludwig van BEETHOVEN“ */
export function composerName(raw) {
  const t = tidy(raw).replace(/\s*[([]?\s*(\*\s*)?\d{4}\s*([-–—/]\s*(\d{4}|\*)?)?\s*[)\]]?\s*$/, '').trim(); if (!t || NONE.test(t)) return t;
  const many = t.split(/\s*(?:\/|&|;|\+)\s*/).filter(Boolean); if (many.length > 1) return many.map(composerName).join(' / ');
  const c = /^([^,]+),\s*(.+)$/.exec(t); const w = (c ? `${c[2]} ${c[1]}` : t).split(' ');
  let i = w.length - 1; if (i > 0 && /^(jun|sen|jr|sr)\.?$/i.test(w[i])) i--;
  // Mehrteilige Nachnamen bleiben ganz, wenn sie schon groß geschrieben sind (Andrew LLOYD WEBBER)
  w[i] = w[i].toLocaleUpperCase('de').replaceAll('ẞ', 'SS'); return w.map((x, k) => (k > 0 && k < i && SMALL.test(x) ? x.toLowerCase() : x)).join(' ');
}
/** Vor- und Nachname einzeln, etwa für zwei Eingabefelder */
export const splitName = (raw) => { const t = composerName(raw); if (!t || NONE.test(t) || t.includes(' / ')) return ['', t]; const w = t.split(' '); let i = w.length - 1; while (i > 0 && w[i - 1] === w[i - 1].toLocaleUpperCase('de') && /\p{L}{2}/u.test(w[i - 1])) i--; return [w.slice(0, i).join(' '), w.slice(i).join(' ')]; };
/** Titel. Untertitel (Komponist) ohne Taktangabe. Fehlende Teile entfallen samt Satzzeichen. */
export function baseName(s) {
  const title = tidy(s.title) || 'Ohne Titel'; const sub = tidy(s.subtitle); const who = composerName(s.composer); return title + (sub ? `${/[.!?…]$/.test(title) ? '' : '.'} ${sub}` : '') + (who ? ` (${who})` : '');
}
/** Taktnummern eines Bereichs; der Auftakt zählt zum ersten vollen Takt */
export function barRange(s, from = 0, to = s.measures.length - 1) { const n = (i) => s.measures[i]?.n || s.measures[i + 1]?.n || s.firstNumber || 1; return [n(from), Math.max(n(from), s.measures[to]?.n || n(from))]; }
/** „Takt 4 - 6“; at: { fromAt, toAt } für Stellen mitten im Takt, dann „Takt 4 (ab 2 und) - 6 (bis 3)“ */
export const rangeName = (s, from, to, at = {}) => {
  const [a, b] = barRange(s, from, to); const lo = at.fromAt ? beatName(s, from, at.fromAt) : ''; const hi = (at.toAt ?? null) !== null ? beatName(s, to, at.toAt) : '';
  if (a === b && from === to) return `Takt ${a}` + (lo && hi ? ` (${lo === hi ? lo : `${lo} - ${hi}`})` : lo ? ` (ab ${lo})` : hi ? ` (bis ${hi})` : ''); return a === b && !lo && !hi ? `Takt ${a}` : `Takt ${a}${lo ? ` (ab ${lo})` : ''} - ${b}${hi ? ` (bis ${hi})` : ''}`;
};
/** Zahlenbereiche mit Bis-Strich, für die Anzeige */
export const dash = (t) => t.replace(/([\d)a-z]) - (?=\d)/g, '$1–');
export const pieceName = (s, from, to, at) => `${baseName(s)}, ${rangeName(s, from, to, at)}`;
/** Kurze Beschriftung eines Übeabschnitts: eigener Name oder die Takte groß, darunter das Stück (Untertitel vor Titel) */
export function sectionLabel(s, sec) {
  const last = s.measures.length - 1; const range = rangeName(s, Math.min(sec.from, last), Math.min(sec.to, last), sec); const sign = sec.zeichen ? signName(s, sec) : ''; const own = !!sign || !/(^|, )Takt \d+( \([^()]*\))?( - \d+( \([^()]*\))?)?$/.test(tidy(sec.name)); return { main: sign || (own ? tidy(sec.name) : range), sub: [own ? range : '', tidy(s.subtitle) || tidy(s.title) || 'Ohne Titel'].filter(Boolean).join(' · ') };
}
/** Welche Angaben noch offen sind. `score.none` merkt sich, was es bei diesem Stück ausdrücklich nicht gibt. */
export const missing = (s) => ['title', 'subtitle', 'composer'].filter((k) => (k === 'title' && !s.none?.title && /^(ohne titel|neues stück)$/i.test(tidy(s.title))) || (!tidy(s[k]) && !s.none?.[k]));
/** Dateiname: nur Zeichen entfernen, die auf Windows oder Android verboten sind */
export const fileName = (t) => tidy(String(t).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')).slice(0, 140).replace(/[. ]+$/, '') || 'Stueck';
