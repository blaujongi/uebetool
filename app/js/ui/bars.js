// „Welche Takte willst du üben?“: gedruckte Taktzahlen eintippen und los. Ein Weg für Stückeliste und Übeansicht.
import { h, fill, dialog, icon } from './dom.js'; import { parseSections } from '../core/sections.js'; import { rangeName } from '../core/naming.js'; import { partial } from '../core/stelle.js'; import { countFields, trial, takeCount } from './naming.js';
/** Liefert { from, to, counted, keep } (Index, einschließlich; counted: Taktzahlen wurden geändert; keep: als Abschnitt speichern statt starten), { circle } für „in den Noten einkreisen“, { reread } für „von der Seite lesen“ (pages: Originalseiten vorhanden; neu: Speichern ist die Hauptaktion) oder undefined */
export async function askBars(score, value = '', rows = null, pages = false, neu = false) {
  const t = trial(score); let hit = null; let changed = false;
  const r = await dialog(neu ? 'Neuer Übeabschnitt' : 'Welche Takte willst du üben?', (c) => {
    const M = t.measures; const marks = M.flatMap((m, i) => (m.mark ? [i] : [])); const go = h('div.act.zwei', h('button' + (neu ? '' : '.pri'), { onclick: () => c('go') }, icon('play'), 'Start'), h('button' + (neu ? '.pri' : ''), { onclick: () => c('keep') }, 'Abschnitt speichern')); const other = h('button', { onclick: () => c('circle') }, icon('lasso'), 'Lieber in den Noten einkreisen'); const say = h('div', { 'aria-live': 'polite' });
    const f = h('input.gross', { type: 'text', value, placeholder: 'z. B. 287-288', 'aria-label': 'Takte', autocomplete: 'off', autocapitalize: 'off', onfocus: (e) => e.target.select(), oninput: () => look(), onkeydown: (e) => { if (e.key === 'Enter' && hit) c(neu ? 'keep' : 'go'); } });
    const nums = h('details', { open: false }, h('summary', 'Taktzahlen stimmen nicht?'), countFields(t, () => { changed = true; look(); }));
    const seite = h('button.pri', { hidden: true, onclick: () => c('reread') }, 'Taktzahlen von der Seite lesen'); if (!pages) seite.style.display = 'none';
    const jump = marks.length ? h('div.chips.marken', h('span.small.mut', 'Abschnitt beginnt bei:'), marks.map((i) => h('button.tog', { onclick: () => { f.value = `${M[i].n}-`; f.focus(); f.setSelectionRange(9, 9); look(); } }, h('b', M[i].mark), ` Takt ${M[i].n}`))) : null;
    const look = () => {
      const v = f.value.trim(); const [x] = v ? parseSections(v, t, rows) : []; hit = x && !x.error ? x : null; go.hidden = !hit; other.hidden = !!v; if (jump) jump.hidden = !!v && !v.endsWith('-'); const a = M[0].n || M[1]?.n || 1; const z = M[M.length - 1].n; const lost = v && !hit && (v.match(/\d+/g) || []).some((n) => +n > z || +n < a);
      if (lost && !changed) nums.open = true;
      seite.hidden = !lost; fill(say, hit ? h('p', h('b', '✓ ' + rangeName(t, hit.from, hit.to, hit)), hit.to > hit.from && !partial(hit) ? ` (${hit.to - hit.from + 1} Takte)` : '') : lost ? h('p.note', `Die App zählt dieses Stück noch als Takt ${a} bis ${z}. ${pages ? 'Lass sie von der Seite lesen oder trage' : 'Trage'} unten eine Zahl ein, die am Anfang einer Zeile gedruckt ist.`) : v ? h('p.small.mut', x?.error || '') : h('p.small.mut', `Zahlen wie auf dem Blatt: Takt ${a} bis ${z}.`, h('br'), 'Auch mitten im Takt: „Takt 4, Zählzeit 2 und bis Takt 6, Zählzeit 3“, kurz „4:2+ bis 6:3“.'));
    }; look(); setTimeout(() => f.focus(), 60);
    return [h('button.ghost.zu', { 'aria-label': 'Schließen', onclick: () => c() }, '✕'), f, say, seite, other, jump, nums, go];
  });
  if (r === 'reread') return { reread: true }; if (r === 'circle') { if (changed) takeCount(score, t); return { circle: true, counted: changed }; } if (!r || !hit) return undefined; if (changed) takeCount(score, t); return { from: hit.from, to: hit.to, fromAt: hit.fromAt, toAt: hit.toAt, counted: changed, keep: r === 'keep' };
}
