// Belohnungssystem: Punkte, Etappenziele, eigene Ziele. Nur Rechnen. Freiwillig; ohne Einschalten wird nichts gezählt.
import { dayKey, addDays, diary, sessionsOf, itemsIn } from './plan.js';

/** Freigeschaltet nach Punkten; ein Rang geht nie verloren */
export const RANKS = [[0, 'Einspielen'], [100, 'Auftakt'], [300, 'Vorspiel'], [1000, 'Kammerkonzert'], [2500, 'Wettbewerb'], [5000, 'Solokonzert'], [10000, 'Großer Saal'], [20000, 'Stehende Ovationen'], [40000, 'Meisterklasse']];
export const rankOf = (p) => { let i = 0; while (RANKS[i + 1] && p >= RANKS[i + 1][0]) i++; return { i, name: RANKS[i][1], from: RANKS[i][0], next: RANKS[i + 1] || null }; };
export const STREAKS = [3, 7, 14, 30, 60, 100, 200, 365];
/** Punkte: je Minute 1; dazu je Übung, Stufe und Etappenziel */
export const PTS = { uebung: 5, stufe: 10, session: 20 };
/** Größe eines eigenen Ziels bestimmt den Anreiz */
export const SIZES = {
  klein: { name: 'Klein', pts: 25, extra: 'Spruch und Witz' },
  mittel: { name: 'Mittel', pts: 100, extra: 'Medaille und Karikatur' },
  gross: { name: 'Groß', pts: 300, extra: 'Pokal, goldenes Bild und Konfetti' },
};
/** Tagespensum in Minuten; daran misst sich, ob ein Minutenziel klein, mittel oder groß ist: unter 7, ab 25 Tagespensen */
export const PENSUM = [15, 30, 60, 90, 120, 180];
export const KINDS = { min: ['Minuten üben', 300, [7, 25]], tage: ['Tage üben', 10, [5, 20]], ueb: ['Übungen schaffen', 20, [10, 50]], frei: ['Eigenes Ziel', 1, null] };
/** Messbare Ziele: Größe folgt aus der Menge. Freie Ziele: selbst gewählt */
export const sizeOf = (g) => { const lim = KINDS[g.kind][2]; if (!lim) return g.size || 'mittel'; const n = g.kind === 'min' ? g.soll / (g.pensum || 30) : g.soll; return n < lim[0] ? 'klein' : n < lim[1] ? 'mittel' : 'gross'; };

export const fresh = () => ({ on: true, since: dayKey(), pts: 0, got: {}, goals: [], pics: [], jokes: [], sayings: 0 });
/** Tage mit Übung und Minuten seit einem Tag, auf Wunsch nur für ein Instrument */
export function facts(data, since, inst = '') {
  const mine = (e) => (e.item || e.session || e).inst === inst; const twice = (e, d) => e.session && (data.days[d.day] || []).some((x) => x.done && x.piece && x.piece === e.session.piece);
  const list = diary(data.days, data.sessions, 'solo', data.metro).filter((d) => d.day >= since).map((d) => { if (!inst) return d; const l = d.entries.filter((e) => mine(e) && !twice(e, d)); return l.length ? { ...d, secs: l.reduce((s, e) => s + (e.extra ?? e.secs), 0) } : null; }).filter(Boolean); const min = {}; for (const d of list) min[d.day] = Math.round(d.secs / 60);
  const done = Object.entries(data.days).filter(([k]) => k >= since).flatMap(([k, l]) => l.filter((x) => x.done && (!inst || x.inst === inst)).map((x) => [k, x]));
  return { min, days: list.map((d) => d.day).sort(), done };
}
/** Übetage in Folge bis heute; ist heute noch nichts geübt, zählt die Folge bis gestern */
export function streak(days, today) { const s = new Set(days); let k = s.has(today) ? today : addDays(today, -1); let n = 0; while (s.has(k)) { n++; k = addDays(k, -1); } return n; }
export function progress(g, data) {
  if (g.done) return g.soll; if (g.kind === 'frei') return 0; const f = facts(data, g.from, g.inst);
  return Math.max(0, { min: () => Object.values(f.min).reduce((a, b) => a + b, 0), tage: () => f.days.length, ueb: () => f.done.length }[g.kind]() - (g.base || 0));
}
/**
 * Neues seit dem letzten Mal gutschreiben. Jeder Anlass hat einen festen Schlüssel und zählt genau einmal; Haken weg und wieder hin
 * bringt nichts, und Punkte werden nie abgezogen. Ergebnis: { state, plus, events } mit den Etappenzielen.
 */
export function settle(old, data, today) {
  const st = structuredClone(old); if (!st.on) return { state: st, plus: 0, events: [] }; let plus = 0; const events = [];
  const give = (key, pts, event) => { const had = st.got[key] || 0; if (pts <= had) return; st.got[key] = pts; plus += pts - had; if (event && !had) events.push({ ...event, pts }); };
  const f = facts(data, st.since);
  for (const [k, m] of Object.entries(f.min)) give('min:' + k, m);
  // Ansporn: Minuten am gewählten Instrument zählen doppelt
  if (st.boost) for (const [k, m] of Object.entries(facts(data, st.boost.from, st.boost.inst).min)) give(`ansporn:${k}:${st.boost.inst}`, m);
  for (const [, x] of f.done) give('ueb:' + x.id, PTS.uebung);
  for (const s of data.sessions) if (dayKey(new Date(s.at)) >= st.since) { const n = (s.passes || []).filter((p) => p.moved).length; give('stufe:' + s.id, n * PTS.stufe, { kind: 'stufe', n, text: s.title }); }
  for (const [k, v] of Object.entries(data.frames)) { if (k < st.since) continue; const l = sessionsOf(v); for (const s of l) { const items = itemsIn(l, s, data.days[k] || []); if (items.length && items.every((x) => x.done)) give(`session:${k}:${s.id}`, PTS.session, { kind: 'session', n: items.length }); } }
  // Folge: gezählt wird die laufende; jede Länge einmal je Beginn der Folge
  const n = streak(f.days, today); const first = addDays(f.days.includes(today) ? today : addDays(today, -1), 1 - n); for (const len of STREAKS) if (n >= len) give(`folge:${first}:${len}`, len * 5, { kind: 'folge', n: len });
  for (const g of st.goals) if (!g.done && g.kind !== 'frei' && progress(g, data) >= g.soll) g.reach = true;
  for (const g of st.goals) if (g.reach && !g.done) { g.done = today; delete g.reach; const size = sizeOf(g); give('ziel:' + g.id, SIZES[size].pts, { kind: 'ziel', size, text: g.text, lohn: g.lohn }); }
  // Eine Folge meldet nur die längste neue Länge
  const best = Math.max(0, ...events.filter((e) => e.kind === 'folge').map((e) => e.n)); st.pts += plus;
  return { state: st, plus, events: events.filter((e) => e.kind !== 'folge' || e.n === best) };
}
/** Nächstes aus einer Liste, ohne Wiederholung, bis alle dran waren */
export function pick(list, seen, rnd = Math.random) { let left = list.filter((x) => !seen.includes(x)); if (!left.length) { const last = seen[seen.length - 1]; seen.length = 0; left = list.length > 1 ? list.filter((x) => x !== last) : list; } const x = left[Math.floor(rnd() * left.length)]; seen.push(x); return x; }
