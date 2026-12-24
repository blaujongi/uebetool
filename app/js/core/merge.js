import { checkMeasures, clone, renumber, newEvent, contexts } from './model.js';
/** Hängt eine weitere Seite an. Fehlt dort die Taktart, gilt die der vorigen Seite, wenn sie besser passt. */
export function appendPage(a, b) {
  const lastTime = contexts(a, a.parts[0]).at(-1).time; const own = b.measures[0].time; if (own && (own.b !== lastTime.b || own.bt !== lastTime.bt)) { const c = clone(b); c.measures[0].time = clone(lastTime); c.measures[0].pickup = false; const d = clone(b); d.measures[0].pickup = false; if (checkMeasures(c).length <= checkMeasures(d).length) b = c; }
  b.measures[0].pickup = false; b.measures[0].page = true; if (b.measures[0].time && b.measures[0].time.b === lastTime.b && b.measures[0].time.bt === lastTime.bt) delete b.measures[0].time;
  const n = Math.max(a.parts.length, b.parts.length); let warn = null; if (a.parts.length !== b.parts.length) warn = `Seite mit ${b.parts.length} statt ${a.parts.length} Stimmen: Zuordnung bitte prüfen.`;
  const rest = () => ({ v: [{ st: 0, ev: [newEvent({ k: 'r', full: true, dur: { b: 1, d: 0 } })] }] });
  for (let i = 0; i < n; i++) {
    if (!a.parts[i]) { const p = clone(b.parts[i]); p.m = a.measures.map(rest); a.parts.push(p); }
    const pa = a.parts[i]; const pb = b.parts[i]; if (!pb) { pa.m.push(...b.measures.map(rest)); continue; }
    const c = contexts(a, pa).at(-1); pa.staves = Math.max(pa.staves, pb.staves); pb.clefs.forEach((cl, st) => { if (JSON.stringify(cl) !== JSON.stringify(c.clefs[st])) (pb.m[0].clef ||= {})[st] = cl; pa.clefs[st] ||= cl; }); if (pb.m[0].key === c.key) delete pb.m[0].key; pa.m.push(...pb.m);
    if (warn) pa.m[a.measures.length].v[0].ev[0].uns = { why: warn };
  }
  a.measures.push(...b.measures); renumber(a); return a;
}
