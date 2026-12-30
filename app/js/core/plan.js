// Übeplan und Übetagebuch: Tage, Wochen, Kategorien. Nur Rechnen, kein Speichern und keine Anzeige.

/** Vorgaben; Namen und Reihenfolge lassen sich ändern, die Kennung bleibt */
export const CATS = [
  { id: 'grund', name: 'Grundlagen (Klang und Intonation)' },
  { id: 'technik', name: 'Grundlagen (Technik)' },
  { id: 'solo', name: 'Solostücke' },
  { id: 'etuede', name: 'Etüden' },
];
const two = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** Mittags, damit die Zeitumstellung keinen Tag verschiebt */
export const dayDate = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (key, n) => { const d = dayDate(key); d.setDate(d.getDate() + n); return dayKey(d); };
/** Montag bis Sonntag der Woche, in der der Tag liegt */
export const weekOf = (key) => { const back = (dayDate(key).getDay() + 6) % 7; return Array.from({ length: 7 }, (_, i) => addDays(key, i - back)); };

/** Sekunden der Läufe [{ at, secs }], die in keinem der Zeiträume [von, bis] (ms) liegen: So zählt nichts doppelt */
export function uncovered(l, covers) {
  const C = covers.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]); let secs = 0;
  for (const x of l) { let a = x.at; const b = x.at + x.secs * 1000; for (const [u, v] of C) { if (v <= a) continue; if (u >= b) break; secs += Math.max(0, u - a) / 1000; a = Math.max(a, v); } secs += Math.max(0, b - a) / 1000; }
  return secs;
}
export const planned = (items) => items.reduce((s, x) => s + x.min, 0);
export const practised = (items) => Math.round(items.reduce((s, x) => s + (x.done?.secs || 0), 0) / 60);
/** Mit Uhrzeit zuerst, nach Uhrzeit; sonst in der Reihenfolge der Eingabe */
export const inOrder = (items) => items.map((x, i) => [x, i]).sort(([a, i], [b, j]) => (a.time || '99').localeCompare(b.time || '99') || i - j).map(([x]) => x);
/** Einträge nach Kategorie; Einträge einer entfernten Kategorie kommen unter „Weiteres“ */
export function byCategory(items, cats) {
  const known = new Set(cats.map((c) => c.id));
  const groups = cats.map((cat) => ({ cat, items: inOrder(items.filter((x) => x.cat === cat.id)) }));
  const rest = items.filter((x) => !known.has(x.cat));
  return rest.length ? [...groups, { cat: { id: '', name: 'Weiteres' }, items: inOrder(rest) }] : groups;
}
/* ---------- Übesession: Beginn (freiwillig), Dauer und Minuten je Kategorie ---------- */
/** Uhrzeit „17:00“ plus Minuten */
export const clockAdd = (time, min) => { const [a, b] = time.split(':').map(Number); const t = (a * 60 + b + min + 1440) % 1440; return `${two(Math.floor(t / 60))}:${two(t % 60)}`; };
/** Übesessions eines Tages nach Beginn; bis 0.12.0 war es eine einzelne ohne Kennung */
export const sessionsOf = (v) => [v || []].flat().map((x) => (x.id ? x : { id: 's1', ...x })).sort((a, b) => (a.start || '99').localeCompare(b.start || '99'));
/** Übungen einer Übesession; was zu keiner gehört, zählt zur ersten */
export const itemsIn = (list, ses, items) => items.filter((x) => (list.find((s) => s.id === x.ses) || list[0]) === ses);
/** Dauer nach Gewichten in Fünf-Minuten-Schritten verteilen; die Summe stimmt immer genau */
export function spread(total, weights) {
  const ids = Object.keys(weights).filter((k) => weights[k] > 0); const sum = ids.reduce((s, k) => s + weights[k], 0); const out = Object.fromEntries(Object.keys(weights).map((k) => [k, 0]));
  if (!sum) return out;
  const units = Math.floor(total / 5); const want = ids.map((k) => [k, (units * weights[k]) / sum]); let left = units;
  for (const [k, w] of want) { out[k] = Math.floor(w) * 5; left -= Math.floor(w); }
  for (const [k] of want.sort((a, b) => (b[1] % 1) - (a[1] % 1)).slice(0, left)) out[k] += 5;
  out[ids[0]] += total % 5; return out;
}
/** Zeitlicher Ablauf: je Kategorie ein Block, darin die Übungen nacheinander; rest = noch freie (oder fehlende) Minuten */
export function timeline(ses, items, cats) {
  let at = 0; const time = (m) => (ses.start ? clockAdd(ses.start, m) : '');
  return byCategory(items, cats).map(({ cat, items: list }) => {
    const min = ses.share[cat.id] || 0; const from = at; at += min; let t = from;
    return { cat, min, from: time(from), to: time(at), rest: min - planned(list), items: list.map((item) => { const x = { item, from: min ? time(t) : '' }; t += item.min; return x; }) };
  });
}

/** Kopien für andere Tage oder Wochen: ohne Erledigt-Vermerk und ohne das, was dort schon steht */
export function copyItems(from, to, uid) {
  const same = (a, b) => a.cat === b.cat && a.text === b.text && a.min === b.min && (a.time || '') === (b.time || '') && (a.ses || 's1') === (b.ses || 's1');
  return from.filter((x) => !to.some((y) => same(x, y))).map(({ done, ...x }) => ({ ...x, id: uid('pl') }));
}
/**
 * Übetagebuch: Erledigtes aus dem Plan und bewertete Durchläufe, neueste Tage zuerst. Ein Durchlauf bekommt die Kategorie, unter der
 * das Stück an dem Tag geplant war, sonst „Solostücke“. Die Zeit eines Stücks, das als erledigt eingetragen ist, zählt nicht doppelt.
 */
export function diary(days, sessions, fallback = 'solo', metro = {}) {
  const out = new Map(); const at = (k) => { if (!out.has(k)) out.set(k, { day: k, secs: 0, entries: [] }); return out.get(k); };
  for (const [k, items] of Object.entries(days)) for (const x of items) if (x.done) { const d = at(k); d.secs += x.done.secs; d.entries.push({ kind: 'plan', at: x.done.at, cat: x.cat, text: x.text, secs: x.done.secs, item: x }); }
  for (const s of sessions) {
    const k = dayKey(new Date(s.at)); const plan = (days[k] || []).filter((x) => x.piece && x.piece === s.piece); const d = at(k);
    if (!plan.some((x) => x.done)) d.secs += s.secs;
    d.entries.push({ kind: 'lauf', at: s.at, cat: plan[0]?.cat || fallback, text: s.title, secs: s.secs, session: s });
  }
  // Metronom: zählt nur, was nicht schon als Übung oder bewerteter Durchlauf zählt
  for (const [k, v] of Object.entries(metro)) if (v.l?.length) {
    const d = at(k); const extra = uncovered(v.l, d.entries.map((e) => [e.at - e.secs * 1000, e.at])); d.secs += extra;
    d.entries.push({ kind: 'metro', at: Math.max(...v.l.map((x) => x.at + x.secs * 1000)), cat: v.cat || 'technik', text: 'Metronom', secs: v.l.reduce((s, x) => s + x.secs, 0), extra, inst: v.inst });
  }
  for (const d of out.values()) d.entries.sort((a, b) => a.at - b.at);
  return [...out.values()].sort((a, b) => b.day.localeCompare(a.day));
}
