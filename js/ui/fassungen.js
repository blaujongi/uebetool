// Nach dem Abgleich: Stücke, die es auf beiden Geräten gab. Je Stück bleibt die bessere Fassung.
import { h, fill, dialog, check, toast } from './dom.js'; import { all, get, put, setting, saveSetting } from '../store.js'; import { isSheet, savePiece } from '../data.js'; import { pairs, settle, moveRefs } from '../core/fassung.js'; import { swapIn, turn } from '../core/aufraeumen.js'; import { me } from '../abgleich.js'; import { photos } from './aufraeumen.js'; import { bereich } from './werkwahl.js';
const KEY = 'aufraeumenOk'; const secs = (p) => p.sections.filter((s) => s.id && !s.archiv).length; const day = (t) => new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
export async function openPairs() { return pairs((await all('pieces')).filter((p) => !isSheet(p)), await setting('herkunft', {}), (await me()).id, await setting(KEY, [])); }
async function apply(x, mit) {
  const n = settle(x, mit); await savePiece(x.a); await savePiece(x.b); for (const g of swapIn(await all('programs'), x.a, x.b)) await put('programs', g);
  for (const s of await all('settings')) { if (s.id.startsWith('plan:')) { const l = moveRefs(s.v, x.a.id, x.b.id, n.ids); if (l) await saveSetting(s.id, l); } else if (s.id === 'uebungen' && s.v?.own) { const l = moveRefs(s.v.own, x.a.id, x.b.id); if (l) await saveSetting(s.id, { ...s.v, own: l }); } }
}
/** Liefert true, wenn etwas geändert wurde; „Später“ lässt alles, wie es ist */
export async function choose(list) {
  if (!list.length) return false;
  const hier = await me(); const von = await setting('herkunft', {}); const of = (p) => von[p.id] || hier; const names = new Map(list.flatMap((x) => [of(x.a), of(x.b)]).map((d) => [d.id, d.name])); const label = (p) => { const d = of(p); return d.id === hier.id ? `${hier.name} (dieses Gerät)` : d.name; };
  const rows = list.map((x) => ({ x, keep: x.a })); let mit = true; const box = h('div.col.aufraeumen'); const go = h('button.pri'); const edit = [];
  const row = (r) => {
    const { x } = r; const wahl = h('div.col', { role: 'radiogroup', 'aria-label': `${x.werk}: Welche Fassung bleibt?` }); const two = [x.a, x.b].sort((p, q) => (of(p).id === hier.id ? 0 : 1) - (of(q).id === hier.id ? 0 : 1));
    const show = () => { fill(wahl, [...two.map((p) => [p, label(p), [bereich(p), `${secs(p)} ${secs(p) === 1 ? 'Abschnitt' : 'Abschnitte'}`, `geändert ${day(p.updated)}`].join(' · ')]), [null, 'Beide behalten', '']].map(([p, t, s]) => h('button.wahlzeile' + (r.keep === p ? '.on' : ''), { role: 'radio', 'aria-checked': String(r.keep === p), onclick: () => { r.keep = p; show(); } }, h('span', t, s ? h('small', s) : null)))); const n = rows.filter((y) => y.keep).length; go.textContent = n ? `Übernehmen (${n})` : 'Beide behalten'; }; edit.push(show); show();
    return h('section.card', h('b', x.b.score.subtitle && !x.konflikt ? `${x.werk}: ${x.b.score.subtitle}` : x.werk), x.art === 'teil' ? h('p.small', `Auf einem Gerät ist es nur ein Ausschnitt (${bereich(x.b)}).`) : null, x.sicher ? null : h('p.small', 'Die Noten wurden verschieden gelesen. Vergleiche die Fotos: Ist es ein anderes Stück, wähle „Beide behalten“.'), wahl, h('details.zeigen', { ontoggle: (e) => { if (e.target.open && !e.target.querySelector('.vergleich')) e.target.append(photos(x, label(x.a), label(x.b))); } }, h('summary', 'Noten vergleichen')));
  };
  fill(box, rows.map(row)); const all_ = (id) => { for (const r of rows) r.keep = r.x.art === 'teil' ? r.x.a : [r.x.a, r.x.b].find((p) => of(p).id === id) || r.x.a; edit.forEach((f) => f()); };
  const yes = await dialog('Welche Fassung bleibt?', (c) => { go.onclick = () => c(true); return [h('p.small', `${list.length === 1 ? 'Ein Stück gibt' : `${list.length} Stücke gibt`} es doppelt. Die andere Fassung kommt ins Archiv, gelöscht wird nichts.`), names.size > 1 && list.length > 1 ? h('div.row.ueberall', h('span', 'Überall nehmen:'), [...names].map(([id, n]) => h('button', { onclick: () => all_(id) }, n))) : null, box, check('Übeabschnitte der anderen Fassung dazunehmen', mit, (v) => { mit = v; }), h('div.act', h('button', { onclick: () => c(false) }, 'Später'), go)]; }, { keep: true });
  if (!yes) return false; let n = 0;
  for (const { x, keep } of rows) { if (!keep) { await saveSetting(KEY, [...await setting(KEY, []), x.key].slice(-300)); continue; } const [a, b] = [await get('pieces', x.a.id), await get('pieces', x.b.id)]; if (!a || !b || a.archiv || b.archiv) continue; const y = { ...x, a, b }; await apply(keep === x.a ? y : turn(y), mit); n++; }
  if (n) toast(`${n} ${n === 1 ? 'Stück' : 'Stücke'} zusammengeführt. Die andere Fassung liegt im Archiv.`); return true;
}
