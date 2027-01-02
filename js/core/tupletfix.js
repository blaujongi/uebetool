// Falsch gelesene Triolen, Sextolen und Quintolen: Geht ein Takt nicht auf, mit einer anderen Gruppe aber genau, wird sie vorgeschlagen.
import { checkMeasures, eventTicks, baseTicks, PPQ, clone } from './model.js'; import { groupTuplet, TUPLET } from './edit.js';
const NORMAL = { 3: 2, 5: 4, 6: 4, 7: 4 }; const plain = (e) => baseTicks({ b: e.dur.b, d: e.dur.d || 0 }); const gid = (e) => (e.dur.t && !e.full ? e.dur.t.g || e.id : null);
/** Gruppe vollständig: Summe der Notenwerte ist ein Vielfaches von n kleinsten Werten */
const whole = (l) => { const k = l.reduce((a, e) => a + plain(e), 0) / Math.min(...l.map(plain)) / l[0].dur.t.n; return Math.abs(k - Math.round(k)) < 1e-6; };
function solve(evs, L) {
  const groups = new Map(); for (const e of evs) { const g = gid(e); if (g) groups.set(g, [...(groups.get(g) || []), e]); } const broken = new Set([...groups].filter(([, l]) => !whole(l)).map(([g]) => g)); const at = []; let t = 0; for (const e of evs) { at.push(t); t += eventTicks(e, L); } const out = [];
  for (let i = 0; i < evs.length; i++) for (let j = i + 1; j < Math.min(evs.length, i + 7); j++) {
    const w = evs.slice(i, j + 1); if (w.some((e) => e.k !== 'n' || e.full || e.dur.b < 8 || e.dur.d)) continue; const inside = new Set(w); const mine = new Set(w.map(gid).filter(Boolean)); if ([...mine].some((g) => groups.get(g).some((e) => !inside.has(e))) || [...broken].some((g) => !mine.has(g))) continue;
    const sum = w.reduce((a, e) => a + plain(e), 0); const n = sum / Math.min(...w.map(plain)); if (!NORMAL[n]) continue; const len = (sum * NORMAL[n]) / n; if (Math.abs(t - w.reduce((a, e) => a + eventTicks(e, L), 0) + len - L) > 2) continue; if (mine.size === 1 && !broken.size && w[0].dur.t?.n === n) continue;
    // Gruppen beginnen auf einem Schlag oder, wenn sie kürzer sind, auf dessen Hälfte
    const beat = Math.abs(at[i] / PPQ - Math.round(at[i] / PPQ)) < 1e-3; const half = Math.abs((at[i] * 2) / PPQ - Math.round((at[i] * 2) / PPQ)) < 1e-3; if (!beat && !(half && len <= PPQ / 2 + 2)) continue; out.push({ ids: w.map((e) => e.id), n, size: w.length, points: (beat ? 4 : 0) + (Math.abs(len / PPQ - Math.round(len / PPQ)) < 1e-3 ? 2 : 0) + (mine.size ? 3 : 0) });
  }
  out.sort((a, b) => b.points - a.points); return out.length && (out.length === 1 || out[0].points > out[1].points) ? out[0] : null;
}
/** Vorschläge { pi, vi, mi, ids, n, size, name }. Nur eindeutige Lösungen; geändert wird hier nichts. */
export function tupletFixes(score) {
  const out = []; for (const c of checkMeasures(score)) { if (c.have <= c.want) continue; const r = solve(score.parts[c.pi].m[c.mi].v[c.vi].ev.filter((e) => !e.gr), c.want); if (!r) continue; const t = clone(score); if (groupTuplet(t, r.ids, r.n) || checkMeasures(t).some((x) => x.pi === c.pi && x.mi === c.mi && x.vi === c.vi)) continue; out.push({ pi: c.pi, vi: c.vi, mi: c.mi, ...r, name: TUPLET[r.n] }); } return out;
}
const COUNT = ['', '', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben'];
/** „die letzten fünf Noten als Sextole“ */
export function fixText(score, f) { const l = score.parts[f.pi].m[f.mi].v[f.vi].ev.filter((e) => !e.gr && e.k === 'n'); const i = l.findIndex((e) => e.id === f.ids[0]); const w = COUNT[f.size]; return `${i + f.size === l.length ? `die letzten ${w} Noten` : i === 0 ? `die ersten ${w} Noten` : `Note ${i + 1} bis ${i + f.size}`} als ${f.name}`; }
export const applyFix = (score, f) => groupTuplet(score, f.ids, f.n);
