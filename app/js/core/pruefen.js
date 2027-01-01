// Stellen zu prüfen: nach dem Lesen unsichere Noten, Takte mit falscher Länge, offene Bögen. Gezählt wird, was in den Übeabschnitten liegt; Ignoriertes ist ausgeblendet, nicht bestätigt.
import { checkMeasures, findEvent, openSlurs } from './model.js'; import { tupletFixes } from './tupletfix.js';
export function problems(s, fixes = false) {
  const out = []; const F = fixes ? tupletFixes(s) : []; checkMeasures(s).forEach((c) => out.push({ mi: c.mi, pi: c.pi, why: c.why, fix: F.find((f) => f.pi === c.pi && f.vi === c.vi && f.mi === c.mi) }));
  s.parts.forEach((p, k) => { p.m.forEach((m, mi) => m.v.forEach((v) => v.ev.forEach((e) => { if (e.uns) out.push({ mi, pi: k, id: e.id, why: e.uns.why }); }))); for (let vi = 0; vi < Math.max(...p.m.map((m) => m.v.length)); vi++) for (const e of openSlurs(p, vi).keys()) out.push({ mi: findEvent(s, e.id).mi, pi: k, id: e.id, bogen: 1, why: 'Bindebogen ohne Ende gelesen. Bogen antippen und das Ende auf die richtige Note ziehen oder ihn löschen.' }); });
  return out.sort((a, b) => a.pi - b.pi || a.mi - b.mi);
}
const key = (s, x) => `${x.pi}:${x.id ? x.id + (x.bogen ? 'b' : '') : 't' + s.measures[x.mi].id}`; const inside = (piece, mi) => (piece.sections || []).some((a) => a.id && !a.archiv && mi >= a.from && mi <= a.to);
/** { offen, aussen (außerhalb der Übeabschnitte), ignoriert }. Ohne Übeabschnitte zählt das ganze Stück. Was außerhalb ignoriert wurde, erscheint wieder, sobald dort ein Abschnitt liegt. */
export function checks(piece, fixes = false) {
  const s = piece.score; const has = (piece.sections || []).some((a) => a.id && !a.archiv); const r = { offen: [], aussen: [], ignoriert: [] };
  for (const x of problems(s, fixes)) { const i = inside(piece, x.mi); const g = piece.ign?.[key(s, x)]; if (g && !(g === 'a' && i)) r.ignoriert.push(x); else if (has && !i && !piece.alles) r.aussen.push(x); else r.offen.push(x); } return r;
}
export function ignore(piece, list) { piece.ign = { ...piece.ign }; for (const x of list) piece.ign[key(piece.score, x)] = inside(piece, x.mi) ? 's' : 'a'; }
