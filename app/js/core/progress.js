// Fortschritt eines Stücks aus den gespeicherten Übesitzungen. Nur Rechnen.
import { dayKey } from './plan.js';
export const rangeKey = (r) => `${r.from}-${r.to}`; const q = (r) => r.program?.q || 1;
/** Geübte Bereiche eines Stücks, der häufigste zuerst: [{ key, from, to, n }] */
export function ranges(list) { const m = new Map(); for (const r of list) { const k = rangeKey(r); const x = m.get(k) || { key: k, from: r.from, to: r.to, n: 0 }; x.n++; m.set(k, x); } return [...m.values()].sort((a, b) => b.n - a.n || (a.key < b.key ? -1 : 1)); }
/** Je Tag: höchstes geschafftes Tempo in Vierteln (0: keins), Anteil richtig, Minuten */
export function byDay(list) {
  const m = new Map(); for (const r of [...list].sort((a, b) => a.at - b.at)) { const day = dayKey(new Date(r.at)); const x = m.get(day) || { day, best: 0, ok: 0, all: 0, secs: 0 }; x.best = Math.max(x.best, (r.best || 0) * q(r)); x.ok += r.ok; x.all += r.ok + r.bad + (r.extra || 0); x.secs += r.secs; m.set(day, x); }
  return [...m.values()].map((x) => ({ ...x, best: Math.round(x.best), pct: x.all ? Math.round((x.ok / x.all) * 100) : null }));
}
const no = (v) => (Number.isFinite(+v) ? +v : 0);
/** Takte, die an mehreren Tagen Fehler hatten. clean: Tage in Folge ohne Fehler seit dem letzten */
export function stubborn(list, top = 6) {
  const L = [...list].sort((a, b) => a.at - b.at); const m = new Map(); for (const r of L) for (const b of r.bars || []) { const x = m.get(b.takt) || { takt: b.takt, n: 0, days: new Set(), last: 0, why: {} }; x.n += b.n; x.days.add(dayKey(new Date(r.at))); x.last = r.at; for (const [w, k] of Object.entries(b.why || {})) x.why[w] = (x.why[w] || 0) + k; m.set(b.takt, x); }
  return [...m.values()].map((x) => ({ takt: x.takt, n: x.n, days: x.days.size, why: Object.entries(x.why).sort((a, b) => b[1] - a[1])[0]?.[0] || '', clean: new Set(L.filter((r) => r.at > x.last && no(r.from) <= no(x.takt) && no(r.to) >= no(x.takt) && r.passes?.length).map((r) => dayKey(new Date(r.at)))).size })).filter((x) => x.days > 1 || x.n > 2).sort((a, b) => Math.min(a.clean, 2) - Math.min(b.clean, 2) || b.days - a.days || b.n - a.n).slice(0, top);
}
/** Reihenfolge beim gemischten Üben: n Stellen, Zahl der Wechsel; zufall: gemischt, nie zweimal dieselbe nacheinander, jede gleich oft */
export function mixOrder(n, turns, zufall, rnd = Math.random) {
  const out = []; while (out.length < turns) { const l = [...Array(n).keys()]; if (zufall) { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } if (n > 1 && l[0] === out[out.length - 1]) l.push(l.shift()); } out.push(...l); } return out.slice(0, turns);
}
