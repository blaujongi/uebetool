// „Welche Takte willst du üben?“: gedruckte Taktzahlen eintippen und los. Ein Weg für Stückeliste und Übeansicht.
import { h, fill, dialog } from './dom.js'; import { parseSections } from '../core/sections.js'; import { rangeName } from '../core/naming.js'; import { countFields, trial, takeCount } from './naming.js';
/** Liefert { from, to, counted } (Index, einschließlich; counted: Taktzahlen wurden geändert) oder undefined */
export async function askBars(score, value = '', rows = null) {
  const t = trial(score); let hit = null; let changed = false;
  const r = await dialog('Welche Takte willst du üben?', (c) => {
    const M = t.measures; const go = h('button.pri', { disabled: true, onclick: () => c(true) }, 'Üben'); const say = h('div', { 'aria-live': 'polite' });
    const f = h('input.gross', { type: 'text', value, placeholder: 'z. B. 287-288', 'aria-label': 'Takte', autocomplete: 'off', autocapitalize: 'off', onfocus: (e) => e.target.select(), oninput: () => look(), onkeydown: (e) => { if (e.key === 'Enter' && hit) c(true); } });
    const nums = h('details', { open: false }, h('summary', 'Taktzahlen stimmen nicht?'), countFields(t, () => { changed = true; look(); }));
    const look = () => {
      const v = f.value.trim(); const [x] = v ? parseSections(v, t, rows) : []; hit = x && !x.error ? x : null; go.disabled = !hit; const a = M[0].n || M[1]?.n || 1; const z = M[M.length - 1].n; const lost = v && !hit && (v.match(/\d+/g) || []).some((n) => +n > z || +n < a);
      if (lost && !changed) nums.open = true;
      fill(say, hit ? h('p', h('b', '✓ ' + rangeName(t, hit.from, hit.to)), hit.to > hit.from ? ` (${hit.to - hit.from + 1} Takte)` : '') : lost ? h('p.note', `Die App zählt dieses Stück noch als Takt ${a} bis ${z}. Trage unten eine Zahl ein, die am Anfang einer Zeile gedruckt ist.`) : v ? h('p.small.mut', x?.error || '') : h('p.small.mut', `Zahlen wie auf dem Blatt: Takt ${a} bis ${z}.`));
    }; look(); setTimeout(() => f.focus(), 60);
    return [f, say, nums, h('div.act', h('button', { onclick: () => c(false) }, 'Abbrechen'), go)];
  });
  if (!r || !hit) return undefined; if (changed) takeCount(score, t); return { from: hit.from, to: hit.to, counted: changed };
}
