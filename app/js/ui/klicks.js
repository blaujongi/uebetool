// Klänge für das Metronom: Kacheln zum Antippen, jeder Tipp spielt den Klang kurz vor
import { h, fill, tile, dialog } from './dom.js'; import { audio, loadHits, click, hit, A } from '../audio/engine.js';
/** [Kennung, Name, Bild (Striche im Feld 24 × 24)] */
export const KLICKS = [
  ['holz', 'Holzblock', 'M3 10l3-4h15l-3 4zM3 10h15v8H3zM18 10l3-4v8l-3 4M6 14h9'], ['signal', 'Hoch und tief', 'M4 16v-3M8 18v-7M12 20V4M16 18v-7M20 16v-3'], ['glocke', 'Kuh\u00adglocke', 'M9 5h6l4 13H5zM9 5V3h6v2M12 18v3'], ['trommel', 'Trommel', 'M4 10a8 3 0 0 0 16 0a8 3 0 0 0-16 0v7a8 3 0 0 0 16 0v-7M9 8L3 2M15 8l6-6'],
  ['triangel', 'Triangel', 'M13 5l8 15H4l7-14M12 2v3M15 13l6-4'], ['klaves', 'Klang\u00adhölzer', 'M3 17L17 4l3 2L6 20zM5 6l3-2 4 5M15 12l5 6-3 2-5-5'], ['becken', 'Becken', 'M2 9c4-3 16-3 20 0-4 2-16 2-20 0zM12 4v17M8 21h8'], ['bongo', 'Bongo', 'M2 8a5 2 0 0 0 10 0a5 2 0 0 0-10 0l1 9h8l1-9M12 10a5 2 0 0 0 10 0a5 2 0 0 0-10 0M13 17h8l1-7'],
  ['schellen', 'Schellen\u00adring', 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 2v4M12 18v4M2 12h4M18 12h4'], ['rassel', 'Rassel', 'M9 9a5 6 0 1 0 10 0a5 6 0 1 0-10 0M10 13l-6 8M13 7v.1M16 8v.1M14 11v.1'], ['klatschen', 'Klatschen', 'M7 20c-3-3-4-6-3-9l3-6 2 1-1 5 6-7 2 1-4 6 5-3 1 2-7 8c-1 1-2 2-4 2zM18 14l3 1M17 18l3 2'], ['weich', 'Weich', 'M4 14c3-8 5-8 8 0s5 8 8 0'],
];
export const klickName = (k) => (KLICKS.find((x) => x[0] === k) || KLICKS[0])[1].replace('\u00ad', '');
const pic = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'klangbild'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); s.append(p); return s; };
/** Bild eines Klangs */
export const klickPic = (k) => pic((KLICKS.find((x) => x[0] === k) || KLICKS[0])[2]);
/** Vorspielen: betonter Schlag und zwei einfache, wie später im Metronom */
export async function hearKlick(k, ueben = false) { const play = ueben ? (k2, t, lv) => hit(k2, t, { strong: lv === 3 }) : click; await audio(); await loadHits(); const t = A.ctx.currentTime + 0.06; hearKlick.on?.forEach((v) => v.stop()); hearKlick.on = [play(k, t, 3), play(k, t + 0.42, 2), play(k, t + 0.84, 2)]; }
const one = ([k, name, d], now, on) => { const t = tile(name, pic(d), k === now, () => on(k)); t.setAttribute('aria-label', klickName(k)); return t; };
/** Fenster mit allen Klängen; bleibt zum Vergleichen offen */
export const allKlicks = (get, set) => dialog('Klang wählen', (c) => { const box = h('div.tiles.lang'); const draw = () => fill(box, KLICKS.map((x) => one(x, get(), (k) => { set(k); draw(); }))); draw(); return [h('p.small.mut', { style: 'margin:0 0 8px' }, 'Antippen spielt den Klang vor. Der erste Schlag im Takt klingt höher oder heller.'), box, h('div.act', h('button.pri', { onclick: () => c() }, 'Fertig'))]; });
/** Reihe vorn im Metronom: vier Klänge und „Mehr …“; der gewählte ist immer dabei */
export function klickRow(get, set) {
  const L = KLICKS.slice(0, 4); if (!L.some((x) => x[0] === get())) L[3] = KLICKS.find((x) => x[0] === get()) || L[3];
  return h('div.reihe', { role: 'group', 'aria-label': 'Klang' }, h('div.small.mut', 'Klang'), h('div.kacheln', L.map((x) => one(x, get(), set)), h('button.tile.mehr', { 'aria-label': 'Alle Klänge', onclick: () => allKlicks(get, set) }, 'Mehr …')));
}
