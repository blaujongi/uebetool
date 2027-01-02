// Seiten eines PDFs auswählen und als Bilder übernehmen
import { withMic } from './voice.js'; import { h, dialog } from './dom.js'; import { openPdf, pageList } from '../pdf.js';
const password = (wrong) => dialog('PDF ist geschützt', (c) => { const f = h('input', { type: 'password', autocomplete: 'off', onkeydown: (e) => { if (e.key === 'Enter') c(f.value); } }); setTimeout(() => f.focus(), 50); return [wrong ? h('p', { style: 'color:var(--bad)' }, 'Das Kennwort stimmt nicht.') : null, h('label.f', 'Kennwort des PDFs', f), h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'), h('button.pri', { onclick: () => c(f.value) }, 'Öffnen'))]; });
const compact = (l) => { const out = []; for (const n of l) { const p = out[out.length - 1]; if (p && p[1] === n - 1) p[1] = n; else out.push([n, n]); } return out.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(', '); };
/** Liefert die gewählten Seiten als JPEG-Bilder mit ihrer Seitenzahl (no); leere Liste bei Abbruch. go: gleich lesen */
export async function pdfPages(file, onstep = () => {}, direct = false) {
  onstep('PDF wird geöffnet …'); const doc = await openPdf(file, password); if (!doc) return [];
  try {
    const pick = doc.pages === 1 ? { l: [1], go: direct } : await choose(doc, file.name, direct); const want = pick?.l; const out = []; out.go = !!pick?.go; for (const [i, n] of (want || []).entries()) { onstep(`Seite ${i + 1} von ${want.length} wird übernommen …`); for (const b of await doc.image(n)) out.push(Object.assign(b, { no: doc.pages > 1 ? n : 0 })); } return out;
  } finally { doc.close(); }
}
function choose(doc, name, direct) {
  const all = Array.from({ length: doc.pages }, (_, i) => i + 1); let on = new Set(); let queue = Promise.resolve(); let gone = false; let io;
  return dialog('Seiten auswählen', (c) => {
    const done = (v) => { gone = true; io?.disconnect(); c(v); }; const list = (now) => () => done({ l: [...on].sort((a, b) => a - b), go: now }); const go = h('button.pri', { onclick: list(direct) }); const only = direct ? h('button', { onclick: list(false) }, 'Weitere Seiten dazu') : null;
    const text = h('input', { type: 'text', placeholder: 'z. B. 3-5, 8', autocomplete: 'off', oninput: () => { const l = pageList(text.value, doc.pages); err.textContent = l ? '' : `Bitte Seiten von 1 bis ${doc.pages} angeben, zum Beispiel 3-5, 8.`; if (l) { on = new Set(l); show(); } } }); const err = h('span.small', { style: 'color:var(--bad)', 'aria-live': 'polite' });
    const tiles = all.map((n) => h('button.shot.pdfpage', { 'aria-label': `Seite ${n}`, onclick: () => { if (on.has(n)) on.delete(n); else on.add(n); text.value = compact([...on].sort((a, b) => a - b)); err.textContent = ''; show(); } }, h('span.pic'), h('b', String(n))));
    const show = () => { tiles.forEach((t, i) => { t.classList.toggle('on', on.has(i + 1)); t.setAttribute('aria-pressed', String(on.has(i + 1))); }); go.disabled = !on.size; if (only) only.disabled = !on.size; const what = on.size === 1 ? (direct ? `Seite ${[...on][0]}` : '1 Seite') : `${on.size} Seiten`; go.textContent = on.size || !direct ? `${what} ${direct ? 'lesen' : 'übernehmen'}` : 'Seite antippen'; }; text.value = compact([...on]); show();
    // Vorschaubilder erst zeichnen, wenn sie ins Bild kommen
    io = new IntersectionObserver((l) => { for (const x of l) if (x.isIntersecting) { io.unobserve(x.target); const i = tiles.indexOf(x.target); queue = queue.then(async () => { if (!gone) x.target.firstChild.append(await doc.canvas(i + 1, 300)); }).catch(() => {}); } }, { rootMargin: '200px' }); tiles.forEach((t) => io.observe(t));
    return [h('p.small.mut', { style: 'margin:0' }, `${name}: ${doc.pages} Seiten. Tippe auf die Seite, die du üben willst. Mehrere gehen auch.`), h('div.row', { style: 'margin:8px 0' }, h('label.f', { style: 'flex:1 1 150px' }, 'Seiten', withMic(text, 'Seiten', (x) => x.replace(/^\s*Seiten?\s*/i, '').replace(/\s*bis\s*/gi, '-').replace(/\s*(?:und|,)\s*/gi, ', '))), h('button', { style: 'align-self:end', onclick: () => { on = new Set(on.size === doc.pages ? [] : all); text.value = compact([...on]); err.textContent = ''; show(); } }, 'Alle / keine')), err, h('div.shots', tiles), h('div.act', h('button', { onclick: () => done(null) }, 'Abbrechen'), only, go)];
  }).finally(() => { gone = true; io?.disconnect(); });
}
