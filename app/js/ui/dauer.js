// Dauer einer gleitenden Temposteigerung: − und + in gebräuchlichen Schritten, ein Tipp auf die Zahl zeigt alle zur Auswahl
import { h, dialog, toast, fmtTime } from './dom.js'; import { parseMinutes } from '../core/einfach.js';
const LASTS = [30, 60, 90, 120, 180, 240, 300, 360, 480, 600, 900, 1200, 1800, 2700, 3600];
export const minutes = (s) => (s % 60 ? fmtTime(s) : String(s / 60)) + ' min';
const ask = (now, note, set) => dialog('Wie lange soll die Steigerung dauern?', (c) => {
  const own = h('input', { type: 'text', inputMode: 'text', value: fmtTime(now), 'aria-label': 'Eigene Dauer in Minuten', onkeydown: (e) => { if (e.key === 'Enter') take(); } }); const take = () => { const s = parseMinutes(own.value); if (!s) return toast('Bitte Minuten eingeben, zum Beispiel 7 oder 4:30, höchstens 60.', true); c(); set(s); };
  return [h('p.small.mut', { style: 'margin:0 0 8px' }, note), h('div.klickwahl.drei', [60, 120, 180, 240, 300, 480, 600, 900, 1200].map((s) => h('button' + (s === now ? '.on' : ''), { 'aria-pressed': String(s === now), onclick: () => { c(); set(s); } }, minutes(s)))), h('div.row', { style: 'margin-top:12px;align-items:flex-end;flex-wrap:nowrap' }, h('label.f', { style: 'flex:1;min-width:0' }, 'Andere Dauer (Minuten)', own), h('button', { onclick: take }, 'Übernehmen')), h('div.act', h('button', { onclick: () => c() }, 'Schließen'))];
});
/** s: Sekunden, note: Text im Fenster, set: neue Sekunden */
export const lastStep = (s, note, set) => { const less = LASTS.findLast((x) => x < s); const more = LASTS.find((x) => x > s); return h('div.dauer', { role: 'group', 'aria-label': 'Dauer der Steigerung' }, h('button', { 'aria-label': 'Kürzer', disabled: !less, onclick: () => set(less) }, '−'), h('button.wert', { 'aria-label': `Dauer ${minutes(s)}. Antippen zum Ändern`, onclick: () => ask(s, note, set) }, h('small', 'in'), h('b', minutes(s))), h('button', { 'aria-label': 'Länger', disabled: !more, onclick: () => set(more) }, '+')); };
