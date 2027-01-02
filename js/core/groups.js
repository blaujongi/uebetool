// Gruppen zusammengesetzter Taktarten (5/8 als 2+3 oder 3+2): je Takt verschieden, vorgeschlagen aus Balken und Notenwerten, von Hand änderbar.
// m.grp: von Hand gewählt, m.gb: aus dem Notenbild oder der Datei gelesen, beide als '2+3'
import { PPQ, contexts, eventTicks, measureTicks } from './model.js'; import { accentGroups, groupings } from './metro.js';
export const groupText = (g) => g.join('+'); const sum = (g) => g.reduce((a, x) => a + x, 0);
/** '2+3' → [2, 3]; null, wenn es nicht zur Taktart passt */
export const readGroup = (t, time) => { const g = String(t || '').split('+').map(Number); return g.length > 1 && g.every((x) => Number.isInteger(x) && x > 0) && g.some((x) => x > 1) && sum(g) === time.b ? g : null; };
/** Wählbare Gruppen einer Taktart, die übliche zuerst; leer, wenn es nichts zu wählen gibt */
export function choices(time) { if (time.bt === 4) return accentGroups(time.b, 4); return time.bt >= 8 && time.b > 4 ? groupings(time.b, time.bt).filter((g) => g.some((x) => x > 1)) : []; }
/** Taktarten ohne gleich lange Schläge: 5/8, 7/8, 5/4, 7/4 … */
export const isUneven = (time) => choices(time).length > 0 && time.b % 3 !== 0;
/**
 * Passende Gruppen zu den Noten eines Taktes. voices: [[{ at, len, rest, join }]] in Nennern der Taktart; join: mit der vorigen Note unter einem Balken (true, false oder unbekannt).
 * null, wenn die Noten nichts hergeben
 */
export function fitGroup(time, voices) {
  const E = 0.02; const C = choices(time); if (C.length < 2) return null;
  const cost = (g) => { const S = []; let at = 0; for (const x of g.slice(0, -1)) S.push((at += x)); let c = 0;
    for (const v of voices) v.forEach((e, i) => { if (!e.full) for (const s of S) if (s > e.at + E && s < e.at + e.len - E) c += 1; const p = v[i - 1]; if (e.join === true && p) for (const s of S) if (s > p.at + E && s < e.at + E) c += 3; if (e.join === false && !S.some((s) => Math.abs(s - e.at) < E)) c += 2; }); return c; };
  const L = C.map((g) => ({ g, c: cost(g) })); const best = Math.min(...L.map((x) => x.c)); return L[0].c === best ? (L.every((x) => x === L[0] || x.c > best) ? L[0].g : null) : L.find((x) => x.c === best).g;
}
/** Noten eines Taktes als Eingabe für fitGroup. joins: Map von Noten-Id auf „mit der vorigen verbunden“ */
export function barVoices(score, mi, time, bar, joins) {
  const beat = (PPQ * 4) / time.bt; return score.parts.flatMap((p) => p.m[mi].v.map((v) => { let at = 0; return v.ev.filter((e) => !e.gr).map((e) => { const len = eventTicks(e, bar) / beat; const j = e.bm === 'j' ? true : e.bm === 's' ? false : joins?.get(e.id); const o = { at, len, full: !!e.full, join: at && e.k === 'n' ? j : undefined }; at += len; return o; }); })).filter((v) => v.length);
}
/** Gruppen aller Takte: [{ g, from }] oder null; from: 'hand' | 'bild' | 'noten' | 'vor' (Voreinstellung) */
export function groupsOf(score, ctx = contexts(score, score.parts[0])) {
  const lens = measureTicks(score); const seen = new Map(); return score.measures.map((m, mi) => {
    const { time } = ctx[mi]; const key = `${time.b}/${time.bt}`; if (!seen.has(key)) seen.set(key, choices(time)); const C = seen.get(key); if (!C.length) return null; const hand = readGroup(m.grp, time); if (hand) return { g: hand, from: 'hand' }; const read = readGroup(m.gb, time); if (read) return { g: read, from: 'bild' };
    const full = (PPQ * 4 * time.b) / time.bt; const own = lens[mi] === full && fitGroup(time, barVoices(score, mi, time, full)); return own ? { g: own, from: 'noten' } : { g: C[0], from: 'vor' };
  });
}
/** Gelesene Balken (joins) je Takt in m.gb festhalten; Anzahl der Takte mit Ergebnis */
export function takeBeams(score, joins) {
  const ctx = contexts(score, score.parts[0]); const lens = measureTicks(score); let n = 0; score.measures.forEach((m, mi) => { const { time } = ctx[mi]; if (choices(time).length < 2) return; const V = barVoices(score, mi, time, lens[mi], joins); if (!V.some((v) => v.some((e) => e.join !== undefined))) return; const g = fitGroup(time, V); if (g) { m.gb = groupText(g); n++; } else delete m.gb; }); return n;
}
/** Muster wie '2+3 3+2' auf Takte verteilen, der Reihe nach wiederholt. at: Taktstellen; null löscht die eigene Wahl */
export function setGroups(score, at, pattern) { at.forEach((mi, i) => { if (pattern) score.measures[mi].grp = groupText(pattern[i % pattern.length]); else delete score.measures[mi].grp; }); }
/** Eingetipptes Muster lesen; wirft bei Fehlern eine Erklärung */
export function readPattern(text, time) {
  const L = String(text).trim().split(/[\s,;/|]+/).filter(Boolean); if (!L.length) throw new Error('Bitte Gruppen eingeben, zum Beispiel 2+3 3+2.'); return L.map((t) => { const g = readGroup(t.replace(/^(\d)(\d+)$/, (x) => [...x].join('+')), time); if (!g) throw new Error(`„${t}“ passt nicht zum ${time.b}/${time.bt}-Takt. Die Summe muss ${time.b} sein.`); return g; });
}
