// Auswertung im einfachen Modus: erst das Gelungene, dann ein Tipp und ein nächster Schritt
import { h, icon, dialog } from './dom.js'; import { friendly, goalOf, starsOf } from '../core/einfach.js'; import { starRow } from './heute.js'; 
/**
 * a: { bar(takt), again(), faster() | null, back() | null, home() | null, task }, ohne a nur zum Ansehen.
 * Ergebnis: Promise, erfüllt nach dem Schließen; der gewählte Schritt läuft danach.
 */
export async function friendlyResult(r, a = null, details = () => {}) {
  const f = friendly(r, !!a?.faster); let next = null; const t = a?.task; const bar = f.bar !== null && a?.bar; const main = !f.heard ? ['Noch einmal', a?.again, 'redo'] : bar && (f.stars < 3 || !a.faster) ? [`Takt ${f.bar} langsam üben`, () => a.bar(f.bar), 'play'] : a?.faster ? ['Etwas schneller', a.faster, 'play'] : a?.back ? ['Wieder alles spielen', a.back, 'play'] : a?.home ? ['Weiter zu „Heute“', a.home, 'star'] : null;
  await dialog(f.title, (c) => { const pick = (g) => () => { next = g; c(); }; return [h('div.freund', { 'data-auswertung': '1' }, f.heard ? h('div.gross', starRow(f.stars, 3)) : null, r.partial ? h('p.small.mut', 'Du hast vorher aufgehört. Gezählt ist, was du gespielt hast.') : null, h('p.gut', f.good), f.tip ? h('p.tippkasten', h('b', 'Tipp: '), f.tip) : null,
    t ? h('p.aufg', t.done ? h('b', 'Aufgabe geschafft! ') : 'Deine Aufgabe: ', starRow(starsOf(t), goalOf(t)), t.done ? null : h('span', ` noch ${goalOf(t) - starsOf(t)}-mal`)) : null),
    main?.[1] ? h('button.play.pri.weiter', { onclick: pick(main[1]) }, icon(main[2]), main[0]) : null,
    h('div.act.drei', h('button.ghost', { onclick: pick(details) }, 'Genau ansehen'), a?.again && f.heard ? h('button', { onclick: pick(a.again) }, 'Noch einmal') : null, h('button', { onclick: () => c() }, 'Fertig'))]; });
  return next;
}
