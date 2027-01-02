// Übeabschnitt einem Satz des Werks zuordnen: Auswahl mit den vorhandenen Sätzen, Vorschlag und „Neuer Satz“
import { h, prompt2, select } from './dom.js'; import { all } from '../store.js'; import { isSheet } from '../data.js'; import { works } from '../core/werke.js'; import { arrangeWork, guessSatz, readSatz, satzText } from '../core/saetze.js'; import { movements } from '../core/model.js';
/** Sätze im Werk des Stücks: { labels, of(s): jetziger Satz oder '', guess(r): eindeutiger Vorschlag für einen Bereich oder '' } */
export async function satzData(piece) {
  const L = (await all('pieces')).filter((x) => !isSheet(x)).map((x) => (x.id === piece.id ? piece : x)); const g = works(L).find((x) => x.items.some((y) => y.id === piece.id)); const { saetze } = arrangeWork(g?.items || [piece]);
  const own = new Map(saetze.flatMap((x) => [...x.stellen.map((y) => [y.s, x.label]), ...x.teile.filter((p) => p.id === piece.id).flatMap((p) => p.sections.map((s) => [s, x.label]))])); for (const x of saetze) for (const y of x.stellen) own.set(y.s, x.label);
  const known = piece.sections.filter((s) => own.has(s)).map((s) => ({ from: s.from, to: s.to, label: own.get(s) })); return { labels: saetze.map((x) => x.label), of: (s) => own.get(s) || '', guess: (r) => (r ? guessSatz(known, r, movements(piece.score), piece.score.measures.length) : '') };
}
/** Auswahlfeld; on(Satz) bei jeder Wahl, '' = kein Satz */
export function satzSelect(D, value, on, name = 'Satz') {
  let now = value; const box = h('span.satzwahl'); const draw = () => { const e = select('', [['', 'Kein Satz'], ...D.labels.map((l) => [l, l]), ['+', 'Neuer Satz …']], now, async (v) => { if (v === '+') { const x = await prompt2('Neuer Satz', 'Nummer und Name, z. B. 10. Das große Tor'); if (x) { const r = readSatz(x); v = r ? satzText(r) : x; if (!D.labels.includes(v)) D.labels.push(v); } else v = now; } now = v; on(v); draw(); }); e.setAttribute('aria-label', name); e.classList.toggle('leer', !now); box.replaceChildren(e); }; draw(); box.set = (v) => { now = v; draw(); }; return box;
}
/** Gewählten Satz am Abschnitt merken */
export function putSatz(s, v, was) { if (v !== was) s.satz = v; }
