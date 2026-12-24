// Seiten eines PDFs auswählen und als Bilder übernehmen
import { h, dialog } from './dom.js'; import { openPdf, pageList } from '../pdf.js';
const password = (wrong) => dialog('PDF ist geschützt', (c) => { const f = h('input', { type: 'password', autocomplete: 'off', onkeydown: (e) => { if (e.key === 'Enter') c(f.value); } }); setTimeout(() => f.focus(), 50); return [wrong ? h('p', { style: 'color:var(--bad)' }, 'Das Kennwort stimmt nicht.') : null, h('label.f', 'Kennwort des PDFs', f), h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'), h('button.pri', { onclick: () => c(f.value) }, 'Öffnen'))]; });
const compact = (l) => { const out = []; for (const n of l) { const p = out[out.length - 1]; if (p && p[1] === n - 1) p[1] = n; else out.push([n, n]); } return out.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(', '); };
const MANY = 8;
/** Liefert die gewählten Seiten als JPEG-Bilder; leere Liste bei Abbruch */
export async function pdfPages(file, onstep = () => {}) {
  onstep('PDF wird geöffnet …'); const doc = await openPdf(file, password); if (!doc) return [];
  try {
    const want = doc.pages === 1 ? [1] : await choose(doc, file.name); const out = []; for (const [i, n] of (want || []).entries()) { onstep(`Seite ${i + 1} von ${want.length} wird übernommen …`); out.push(...await doc.image(n)); } return out;
  } finally { doc.close(); }
}
function choose(doc, name) {
  const all = Array.from({ length: doc.pages }, (_, i) => i + 1); let on = new Set(doc.pages <= MANY ? all : []); let queue = Promise.resolve(); let gone = false; let io;
  return dialog('Seiten auswählen', (c) => {
    const done = (v) => { gone = true; io?.disconnect(); c(v); }; const go = h('button.pri', { onclick: () => done([...on].sort((a, b) => a - b)) });
    const text = h('input', { type: 'text', placeholder: 'z. B. 3-5, 8', autocomplete: 'off', oninput: () => { const l = pageList(text.value, doc.pages); err.textContent = l ? '' : `Bitte Seiten von 1 bis ${doc.pages} angeben, zum Beispiel 3-5, 8.`; if (l) { on = new Set(l); show(); } } }); const err = h('span.small', { style: 'color:var(--bad)', 'aria-live': 'polite' });
    const tiles = all.map((n) => h('button.shot.pdfpage', { 'aria-label': `Seite ${n}`, onclick: () => { if (on.has(n)) on.delete(n); else on.add(n); text.value = compact([...on].sort((a, b) => a - b)); err.textContent = ''; show(); } }, h('span.pic'), h('b', String(n))));
    const show = () => { tiles.forEach((t, i) => { t.classList.toggle('on', on.has(i + 1)); t.setAttribute('aria-pressed', String(on.has(i + 1))); }); go.disabled = !on.size; go.textContent = on.size === 1 ? '1 Seite übernehmen' : `${on.size} Seiten übernehmen`; }; text.value = compact([...on]); show();
    // Vorschaubilder erst zeichnen, wenn sie ins Bild kommen
    io = new IntersectionObserver((l) => { for (const x of l) if (x.isIntersecting) { io.unobserve(x.target); const i = tiles.indexOf(x.target); queue = queue.then(async () => { if (!gone) x.target.firstChild.append(await doc.canvas(i + 1, 300)); }).catch(() => {}); } }, { rootMargin: '200px' }); tiles.forEach((t) => io.observe(t));
    return [h('p.small.mut', { style: 'margin:0' }, `${name}: ${doc.pages} Seiten. Tippe auf die Notenseiten deines Stücks.`), h('div.row', { style: 'margin:8px 0' }, h('label.f', { style: 'flex:1 1 150px' }, 'Seiten', text), h('button', { style: 'align-self:end', onclick: () => { on = new Set(on.size === doc.pages ? [] : all); text.value = compact([...on]); err.textContent = ''; show(); } }, 'Alle / keine')), err, h('div.shots', tiles), h('div.act', h('button', { onclick: () => done(null) }, 'Abbrechen'), go)];
  }).finally(() => { gone = true; io?.disconnect(); });
}
