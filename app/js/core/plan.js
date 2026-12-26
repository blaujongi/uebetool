// Übeplan und Übetagebuch: Tage, Wochen, Kategorien. Nur Rechnen, kein Speichern und keine Anzeige.

/** Vorgaben; Namen und Reihenfolge lassen sich ändern, die Kennung bleibt */
export const CATS = [
  { id: 'grund', name: 'Grundlagen', sub: 'Klang und Intonation' },
  { id: 'technik', name: 'Technik', sub: 'Bindungen, Tonleitern' },
  { id: 'etuede', name: 'Etüden', sub: '' },
  { id: 'stueck', name: 'Stücke', sub: '' },
];
const two = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** Mittags, damit die Zeitumstellung keinen Tag verschiebt */
export const dayDate = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (key, n) => { const d = dayDate(key); d.setDate(d.getDate() + n); return dayKey(d); };
/** Montag bis Sonntag der Woche, in der der Tag liegt */
export const weekOf = (key) => { const back = (dayDate(key).getDay() + 6) % 7; return Array.from({ length: 7 }, (_, i) => addDays(key, i - back)); };

export const planned = (items) => items.reduce((s, x) => s + x.min, 0);
export const practised = (items) => Math.round(items.reduce((s, x) => s + (x.done?.secs || 0), 0) / 60);
/** Mit Uhrzeit zuerst, nach Uhrzeit; sonst in der Reihenfolge der Eingabe */
export const inOrder = (items) => items.map((x, i) => [x, i]).sort(([a, i], [b, j]) => (a.time || '99').localeCompare(b.time || '99') || i - j).map(([x]) => x);
/** Einträge nach Kategorie; Einträge einer entfernten Kategorie kommen unter „Weiteres“ */
export function byCategory(items, cats) {
  const known = new Set(cats.map((c) => c.id));
  const groups = cats.map((cat) => ({ cat, items: inOrder(items.filter((x) => x.cat === cat.id)) }));
  const rest = items.filter((x) => !known.has(x.cat));
  return rest.length ? [...groups, { cat: { id: '', name: 'Weiteres', sub: '' }, items: inOrder(rest) }] : groups;
}
/** Kopien für andere Tage oder Wochen: ohne Erledigt-Vermerk und ohne das, was dort schon steht */
export function copyItems(from, to, uid) {
  const same = (a, b) => a.cat === b.cat && a.text === b.text && a.min === b.min && (a.time || '') === (b.time || '');
  return from.filter((x) => !to.some((y) => same(x, y))).map(({ done, ...x }) => ({ ...x, id: uid('pl') }));
}
/**
 * Übetagebuch: Erledigtes aus dem Plan und bewertete Durchläufe, neueste Tage zuerst. Ein Durchlauf bekommt die Kategorie, unter der
 * das Stück an dem Tag geplant war, sonst „Stücke“. Die Zeit eines Stücks, das als erledigt eingetragen ist, zählt nicht doppelt.
 */
export function diary(days, sessions, fallback = 'stueck') {
  const out = new Map(); const at = (k) => { if (!out.has(k)) out.set(k, { day: k, secs: 0, entries: [] }); return out.get(k); };
  for (const [k, items] of Object.entries(days)) for (const x of items) if (x.done) { const d = at(k); d.secs += x.done.secs; d.entries.push({ kind: 'plan', at: x.done.at, cat: x.cat, text: x.text, secs: x.done.secs, item: x }); }
  for (const s of sessions) {
    const k = dayKey(new Date(s.at)); const plan = (days[k] || []).filter((x) => x.piece && x.piece === s.piece); const d = at(k);
    if (!plan.some((x) => x.done)) d.secs += s.secs;
    d.entries.push({ kind: 'lauf', at: s.at, cat: plan[0]?.cat || fallback, text: s.title, secs: s.secs, session: s });
  }
  for (const d of out.values()) d.entries.sort((a, b) => a.at - b.at);
  return [...out.values()].sort((a, b) => b.day.localeCompare(a.day));
}
