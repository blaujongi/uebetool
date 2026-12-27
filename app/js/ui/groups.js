// Gruppen im zusammengesetzten Takt wählen: für alle Takte des Bereichs, als wiederkehrendes Muster oder für einen einzelnen Takt
import { h, fill, dialog, icon, seg, toast } from './dom.js'; import { choices, groupText, groupsOf, readPattern, setGroups } from '../core/groups.js'; import { contexts } from '../core/model.js';
const key = (t) => `${t.b}/${t.bt}`;
/** Takte des Bereichs mit wählbaren Gruppen: Map von '5/8' auf { time, at: [Taktstellen] } */
export function grouped(score, from, to) { const ctx = contexts(score, score.parts[0]); const out = new Map(); for (let i = from; i <= to; i++) { const { time } = ctx[i]; if (choices(time).length < 2) continue; const k = key(time); if (!out.has(k)) out.set(k, { time, at: [] }); out.get(k).at.push(i); } return out; }
/** Kurzfassung: '2+3', '2+3 und 3+2 im Wechsel' oder 'von Takt zu Takt verschieden' */
export function groupsShort(score, at) { const G = groupsOf(score); const L = at.map((i) => groupText(G[i].g)); if (L.every((x) => x === L[0])) return L[0]; return L.every((x, i) => x === L[i % 2]) ? `${L[0]} und ${L[1]} im Wechsel` : 'von Takt zu Takt verschieden'; }
/** label: Taktstelle → gedruckte Taktzahl. Liefert true, wenn etwas geändert wurde */
export async function askGroups(score, from, to, label) {
  const T = grouped(score, from, to); if (!T.size) return false; const was = score.measures.map((m) => m.grp); let now = [...T.keys()][0]; const back = () => score.measures.forEach((m, i) => { if (was[i]) m.grp = was[i]; else delete m.grp; });
  const done = await dialog('Gruppen im Takt', (c) => {
    const box = h('div.col.gruppen'); let text = ''; const draw = () => {
      const { time, at } = T.get(now); const C = choices(time); const G = groupsOf(score); const L = at.map((i) => groupText(G[i].g)); const own = at.some((i) => score.measures[i].grp); const same = (P) => own && L.every((x, i) => x === groupText(P[i % P.length])); const set = (P) => () => { setGroups(score, at, P); draw(); };
      const pick = (name, P) => h('button.tog' + (P ? (same(P) ? '.on' : '') : own ? '' : '.on'), { 'aria-pressed': String(P ? same(P) : !own), onclick: set(P) }, name); const turn = (i, k) => () => { const n = C.findIndex((g) => groupText(g) === L[k]); score.measures[i].grp = groupText(C[(n + 1) % C.length]); draw(); };
      const field = h('input', { value: text, placeholder: `${groupText(C[0])} ${groupText(C[1])}`, 'aria-label': 'Eigenes Muster', autocomplete: 'off', oninput: (e) => { text = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') apply(); } }); const apply = () => { try { set(readPattern(text, time))(); } catch (e) { toast(e.message, true); } };
      const y = box.querySelector('.taktgruppen')?.scrollTop || 0;
      fill(box, T.size > 1 ? seg([...T.keys()].map((k) => [k, k]), now, (v) => { now = v; text = ''; draw(); }) : null,
        h('div.small.mut', `Alle ${now}-Takte von Takt ${label(from)} bis ${label(to)}:`), h('div.row', pick('Wie in den Noten', null), C.map((g) => pick(groupText(g), [g])), pick(`${groupText(C[0])} / ${groupText(C[1])} im Wechsel`, [C[0], C[1]]), pick(`${groupText(C[1])} / ${groupText(C[0])} im Wechsel`, [C[1], C[0]])),
        h('div.small.mut', 'Eigenes Muster, wiederholt sich:'), h('div.row', { style: 'flex-wrap:nowrap' }, field, h('button', { onclick: apply }, 'Anwenden')),
        h('div.small.mut', 'Einzelner Takt: antippen, bis es passt.'), h('div.taktgruppen', at.map((i, k) => h('button', { 'aria-label': `Takt ${label(i)}: ${L[k]}, ändern`, onclick: turn(i, k) }, h('span.small.mut', `Takt ${label(i)}`), h('b', L[k])))),
        h('div.act', h('button', { onclick: () => c(false) }, 'Abbrechen'), h('button.pri', { onclick: () => c(true) }, icon('check'), 'Übernehmen'))); box.querySelector('.taktgruppen').scrollTop = y;
    }; draw(); return box;
  }, { keep: true });
  if (!done) { back(); return false; } return score.measures.some((m, i) => m.grp !== was[i]);
}
