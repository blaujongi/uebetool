import './install.js'; import { h, fill, icon, toast, setExpert } from './ui/dom.js'; import { persist, setting } from './store.js'; import { A } from './audio/engine.js'; import { renamePieces } from './data.js'; import { initOffline, startFresh, sayUpdated } from './offline.js';
const NAV = [['', 'Start', 'home', 'start'], ['stuecke', 'Stücke', 'book', 'stuecke'], ['metronom', 'Metronom', 'metro', 'metronom'], ['stimmen', 'Stimmgerät', 'fork', 'stimmen'], ['instrumente', 'Instrumente', 'horn', 'instrumente'], ['mehr', 'Mehr', 'more', 'mehr']];
const view = document.getElementById('view'); let leave = null; let token = 0;
const routes = [
  [/^stueck\/([^/]+)(?:\/(\w+))?$/, () => import('./ui/piece.js')], [/^metronom$/, () => import('./ui/metronome.js')], [/^uebungen$/, () => import('./ui/uebungen.js')], [/^stimmen$/, () => import('./ui/tuner.js')], [/^instrumente(?:\/([^/]+))?$/, () => import('./ui/instruments.js')], [/^mehr$/, () => import('./ui/more.js')], [/^plan(?:\/(tag|woche|tagebuch|ziele))?$/, () => import('./ui/plan.js')], [/^programm\/([^/]+)$/, () => import('./ui/program.js')], [/^geteilt$/, async () => { sessionStorage.setItem('oeffne', 'geteilt'); history.replaceState(null, '', '#/stuecke'); return import('./ui/library.js'); }], [/^stuecke$/, () => import('./ui/library.js')], [/^$/, () => import('./ui/home.js')],
];
async function route() {
  const path = location.hash.replace(/^#\/?/, '').split('?')[0]; const my = ++token; document.body.classList.remove('full'); try { await leave?.(); } catch (e) { console.error(e); } leave = null;
  const first = path.split('/')[0]; const here = NAV.find(([p]) => p === (/^(stueck|programm|geteilt|uebungen)$/.test(first) ? 'stuecke' : first)) || NAV[0]; document.body.dataset.area = here[3]; fill(document.getElementById('nav'), ...NAV.map((n) => h('a.a-' + n[3] + (n === here ? '.on' : ''), { href: '#/' + n[0], 'aria-label': n[1], title: n[1], 'aria-current': n === here ? 'page' : null }, h('span.ni', icon(n[2])), h('span.nl', n[1]))));
  for (const [re, load] of routes) { const m = re.exec(path); if (!m) continue; try { const mod = await load(); if (my !== token) return; fill(view, ); view.scrollTop = 0; const off = await mod.mount(view, ...m.slice(1)); if (my !== token) { off?.(); return; } leave = off || null; } catch (e) { console.error(e); fill(view, h('div.page', h('h1', 'Das hat nicht geklappt'), h('p', String(e.message || e)), h('a.btn', { href: '#/' }, 'Zum Start'))); } return; }
  location.hash = '#/';
}
/** Am PC: Dateien hineinziehen oder einen Screenshot mit Strg+V einfügen, auf Start und Stückeliste */
const mayTake = () => /^(#\/?(stuecke)?)?$/.test(location.hash) && !document.querySelector('dialog[open]');
async function takeFiles(e, files) { if (!files.length || !mayTake()) return; e.preventDefault(); const l = [...files]; await (await import('./shared.js')).giveShared(l); if (location.hash === '#/geteilt') route(); else location.hash = '#/geteilt'; }
addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }); addEventListener('drop', (e) => { if (e.dataTransfer?.files.length) { e.preventDefault(); takeFiles(e, e.dataTransfer.files); } });
addEventListener('paste', (e) => { if (!e.target.closest?.('input,textarea')) takeFiles(e, e.clipboardData?.files || []); });
addEventListener('hashchange', route); addEventListener('unhandledrejection', (e) => { console.error(e.reason); toast('Fehler: ' + (e.reason?.message || e.reason), true); });
await Promise.race([Promise.all(['400 20px Bravura', '400 12px Academico'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
A.a4 = await setting('a4', 443).catch(() => 443); A.level = await setting('laut', 100).catch(() => 100); setExpert(await setting('experte', false).catch(() => false)); await startFresh().catch((e) => console.warn(e)); await renamePieces().catch((e) => console.error(e)); route(); sayUpdated(); initOffline(); persist();
