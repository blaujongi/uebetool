// Seiten in falscher Reihenfolge: ein Hinweis, ein Tipp, mit Rückgängig
import { h, undoToast } from './dom.js'; import { disorder, orderPages } from '../core/einfuegen.js';
const PARTS = ['score', 'pages', 'ink', 'sections', 'practice', 'recs'];
/** save: Stück speichern, after: neu zeichnen. Liefert den Hinweis oder null */
export function orderNote(piece, save, after) {
  const d = disorder(piece.score); if (!d) return null; const text = `Takt ${d.spans.map(([a, b]) => (a === b ? a : `${a}–${b}`)).join(', ')}`;
  const go = async () => { const old = structuredClone(Object.fromEntries(PARTS.map((k) => [k, piece[k]]))); orderPages(piece); await save(); after(); undoToast(`Geordnet: ${text}`, async () => { Object.assign(piece, old); await save(); after(); }); };
  return h('div.note.row.sp.reihenote', h('span', d.turn ? 'Die Seiten stehen nicht in der Reihenfolge der Taktzahlen. ' : 'Eine Taktzahl am Seitenanfang passt nicht mehr. ', h('b', `Danach: ${text}.`)), h('button.pri', { onclick: go }, d.turn ? 'Seiten ordnen' : 'Taktzahlen richtigstellen'));
}
