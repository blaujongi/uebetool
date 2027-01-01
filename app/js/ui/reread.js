// Taktzahlen und Abschnitte eines schon gespeicherten Stücks nachträglich von den Originalseiten lesen. Noten und Bearbeitungen bleiben unberührt.
import { h, dialog, toast } from './dom.js'; import { getBlob } from '../store.js'; import { recognise, releaseOmr } from '../omr.js'; import { stayAwake } from '../awake.js'; import { readBarNumbers, applyCount } from '../barnumbers.js'; import { assemble, usual } from './importer.js'; import { takeTimes } from '../core/merge.js';
/** Liefert true, wenn etwas gelesen und ins Stück übernommen wurde */
export async function reread(piece) {
  const s = piece.score; const txt = h('p', { 'aria-live': 'polite' }, 'Es geht los …'); let over = false; let stop = null; const lock = stayAwake('Taktzahlen werden gelesen');
  const shown = dialog('Taktzahlen von der Seite lesen', (c) => { stop = c; return [txt, h('p.small.mut', 'Das dauert je Seite einige Minuten. Taktarten werden mit berichtigt. Deine Noten und Änderungen bleiben, wie sie sind.'), h('div.act', h('button', { onclick: () => c() }, 'Anhalten'))]; }, { keep: true }).then(() => { over = true; releaseOmr(); });
  try {
    const blobs = []; for (const id of piece.pages) { const b = await getBlob(id); if (!b) throw new Error('Eine Originalseite fehlt auf diesem Gerät.'); blobs.push(b); }
    const results = []; for (const [i, b] of blobs.entries()) { results.push(await recognise(b, (q) => { txt.textContent = `Seite ${i + 1} von ${blobs.length}${q.staffs ? `, Zeile ${q.staffs} fertig` : ''} …`; })); if (over) return false; } releaseOmr();
    txt.textContent = 'Taktzahlen und Abschnitte werden gelesen …'; const k = usual(results); const c = await readBarNumbers(s, results, k, blobs); if (over) return false; const fresh = assemble(results, k); if (!c || (!(c.first > 1) && !c.chains && !c.anchors.length && !c.marks.length)) { const n = takeTimes(s, fresh); if (n) { toast(`Taktart in ${n} ${n === 1 ? 'Takt' : 'Takten'} berichtigt. Taktzahlen waren nicht lesbar.`); return true; } toast('Auf der Seite waren keine Taktzahlen lesbar. Trage bitte eine von Hand ein.', true); return false; }
    // Schlussstriche trennen die Sätze; ältere Fassungen haben sie nicht erkannt
    if (fresh.measures.length === s.measures.length) fresh.measures.forEach((m, i) => { if (m.bar === 'final' && !s.measures[i].bar) s.measures[i].bar = 'final'; }); const times = takeTimes(s, fresh);
    if (!c.chains) for (const m of s.measures) delete m.no; applyCount(s, c, piece); toast(`Gelesen: Takt ${s.measures[0].n} bis ${s.measures[s.measures.length - 1].n}${c.marks.length ? `, Abschnitte ${c.marks.map((x) => x.mark).join(', ')}` : ''}${times ? `, Taktart in ${times} ${times === 1 ? 'Takt' : 'Takten'} berichtigt` : ''}${c.joined ? `, ${c.joined} gestrichelte ${c.joined === 1 ? 'Linie' : 'Linien'} erkannt` : ''}.`); return true;
  } catch (e) { if (!over) toast(e.message, true); return false; } finally { lock.stop(); if (!over) stop(); await shown; }
}
