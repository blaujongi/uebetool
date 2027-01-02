// Dasselbe Stück von zwei Geräten: Paare finden und die bessere Fassung behalten. Gelöscht wird nichts, die andere kommt ins Archiv.
import { align, merge } from './aufraeumen.js'; import { works } from './werke.js';
const STAND = / \(Stand [^()]+\)$/; const ends = (s) => [s.measures[0]?.n || 1, s.measures[s.measures.length - 1]?.n || 1]; const voices = (p) => p.score.parts.map((x) => x.name).join('|').toLowerCase(); const secs = (p) => (p.sections || []).filter((s) => s.id && !s.archiv).length; const byNumber = (a, b) => { const at = new Map(a.score.measures.map((m, i) => [m.n, i])); return b.score.measures.map((m) => at.get(m.n) ?? null); };
/**
 * von: Herkunft je Stück { id: { id, name } }, ohne Eintrag stammt es von hier. ok: Schlüssel, bei denen beide Fassungen bleiben sollen.
 * → [{ key, art, a, b, map, sicher, konflikt, werk }], a ist der Vorschlag. art 'doppelt': beide zeigen ungefähr dieselben Takte, 'teil': b ist nur ein Ausschnitt von a
 */
export function pairs(pieces, von = {}, hier = '', ok = []) {
  const no = new Set(ok); const L = pieces.filter((p) => !p.archiv && !p.ue && p.score.measures.length); const from = (p) => von[p.id]?.id || hier; const out = []; const gone = new Set();
  const pair = (a, b, map, sicher, konflikt, werk) => { const key = [a.id, b.id].sort().join('+'); gone.add(b.id); if (no.has(key)) return; const M = map.filter((i) => i !== null); out.push({ key, art: konflikt || (M.length && M[M.length - 1] - M[0] + 1 >= a.score.measures.length * 0.85) ? 'doppelt' : 'teil', a, b, map, sicher, konflikt, werk }); };
  // Auf beiden Geräten geändert: Der Abgleich hat die ältere Fassung mit „Stand …“ im Namen danebengelegt
  for (const c of L) { const a = STAND.test(c.score.title || '') && L.find((p) => p !== c && c.id.startsWith(p.id + '-')); if (a) { const x = align(a.score, c.score); pair(a, c, x.deckung >= 0.6 ? x.map : byNumber(a, c), true, true, a.score.title || 'Ohne Titel'); } }
  for (const g of works(L.filter((p) => !gone.has(p.id)))) {
    const I = [...g.items].sort((x, y) => x.score.measures.length - y.score.measures.length || secs(x) - secs(y) || (x.updated || 0) - (y.updated || 0));
    for (const [k, b] of I.entries()) {
      let best = null; for (const a of I.slice(k + 1)) { if (from(a) === from(b) || a.score.parts.length !== b.score.parts.length) continue; const x = align(a.score, b.score); let map = x.map; const sicher = x.deckung >= 0.6;
        // Verschieden gelesen: Dann entscheiden Stimme, Titel und dieselben Taktzahlen. Das Foto zeigt, ob es stimmt.
        if (!sicher) { const [p, q] = [ends(a.score), ends(b.score)]; if (voices(a) !== voices(b) || Math.min(p[1], q[1]) - Math.max(p[0], q[0]) + 1 < (Math.min(p[1] - p[0], q[1] - q[0]) + 1) * 0.6) continue; map = byNumber(a, b); if (!map.some((i) => i !== null)) continue; }
        const r = +sicher + x.deckung; if (!best || r > best.r) best = { a, map, sicher, r }; }
      if (best) pair(best.a, b, best.map, best.sicher, false, g.name);
    }
  }
  return out;
}
/** Beide Fassungen zusammenführen: a bleibt, b kommt ins Archiv. mit: Übeabschnitte von b mitnehmen. Ändert beide Stücke; liefert { neu, offen, ids } */
export function settle(x, mit = true) {
  const { a, b } = x; const n = mit ? merge(x) : { neu: 0, offen: 0, ids: {} }; if (x.konflikt) { a.score.title = (a.score.title || '').replace(STAND, ''); delete a.copyOf; } b.archiv = Date.now(); return n;
}
/** Übeplan und eigene Übungen zeigen danach auf die bleibende Fassung. Liefert den neuen Wert oder null, wenn nichts zu ändern ist */
export function moveRefs(list, a, b, ids = {}) { let hit = false; const out = list.map((e) => { if (e?.piece !== b) return e; hit = true; const { sec, ...rest } = e; return { ...rest, piece: a, ...(ids[sec] ? { sec: ids[sec] } : {}) }; }); return hit ? out : null; }
