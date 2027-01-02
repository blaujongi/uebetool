// Abschnittszeichen antippen und bei mehrfachen Taktzahlen nachfragen
import { h, fill } from './dom.js'; import { signs } from '../core/zeichen.js'; import { dash, rangeName } from '../core/naming.js';
/** Reihe der gedruckten Zeichen: ein Tipp wählt eines, ein zweiter bis dorthin. cur() liefert den gewählten Bereich */
export function signChips(score, cur, on) {
  const L = signs(score); let a = null; const box = h('div.chips.marken', { role: 'group', 'aria-label': 'Abschnittszeichen' }); const draw = () => { const r = cur(); fill(box, L.map((x, k) => { const sel = !!r && x.from >= r.from && x.to <= r.to; return h('button.tog' + (sel ? '.on' : ''), { type: 'button', 'aria-pressed': String(sel), 'aria-label': `Abschnitt ${x.name}, ab Takt ${score.measures[x.from].n}`, onclick: () => { const from = a !== null && a !== k ? Math.min(a, k) : k; const to = a !== null && a !== k ? Math.max(a, k) : k; a = a !== null && a !== k ? null : k; on({ from: L[from].from, to: L[to].to }, L[from].name + (from === to ? '' : `-${L[to].name}`)); draw(); } }, h('b', x.name)); })); }; draw(); return Object.assign(box, { draw });
}
/** „Diese Takte gibt es mehrfach“: die möglichen Stellen zum Antippen */
export function whichOne(score, options, on) {
  const S = signs(score); const near = (r) => { const x = S.filter((q) => q.from <= r.from).pop(); return x ? `beim Abschnittszeichen ${x.name}` : 'vor dem ersten Abschnittszeichen'; }; const M = score.measures; const T = (r) => { let i = r.from; while (i && M[i].n > M[i - 1].n) i--; let k = r.from; while (k < M.length - 1 && M[k + 1].n > M[k].n) k++; return `in Takt ${M[i].n}–${M[k].n}`; };
  return h('div.mehrfach', { role: 'group', 'aria-label': 'Welche Stelle ist gemeint?' }, h('p.small', { style: 'margin:0 0 6px' }, 'Das kommt mehrfach vor. Welche Stelle meinst du?'), options.map((r, i) => h('button.wahlzeile', { type: 'button', onclick: () => on(r) }, h('span', h('b', `${i + 1}. ${dash(rangeName(score, r.from, r.to, r))}`), h('small', `${S.length ? near(r) + ', ' : ''}${T(r)}`)))));
}
