import './install.js'; import { h, fill, icon, toast, setExpert, isExpert } from './ui/dom.js'; import { persist, setting } from './store.js'; import { A } from './audio/engine.js'; import { renamePieces } from './data.js'; import { offered, auto, sync, comeBack, fresh } from './onedrive.js'; import { initOffline, startFresh, sayUpdated } from './offline.js';
const NAV = [['', 'Start', 'home', 'start'], ['stuecke', 'Stücke', 'book', 'stuecke'], ['metronom', 'Metronom', 'metro', 'metronom'], ['stimmen', 'Stimmgerät', 'fork', 'stimmen'], ['instrumente', 'Instrumente', 'horn', 'instrumente'], ['mehr', 'Mehr', 'more', 'mehr']];
/** Im einfachen Modus nur die Wege, die man beim Üben braucht; alles andere steht unter „Mehr“ */
const EASY = [NAV[0], ['heute', 'Heute', 'star', 'heute'], NAV[1], NAV[5]];
const view = document.getElementById('view'); let leave = null; let token = 0;
const routes = [
  [/^heute$/, () => import('./ui/heute.js')],
  [/^stueck\/([^/]+)(?:\/(\w+))?$/, () => import('./ui/piece.js')], [/^metronom$/, () => import('./ui/metronome.js')], [/^fortschritt(?:\/([^/]+))?$/, () => import('./ui/progress.js')], [/^abgleich(?:\/(.+))?$/, () => import('./ui/abgleich.js')], [/^onedrive$/, () => import('./ui/onedrive.js')], [/^mischen$/, () => import('./ui/mischen.js')], [/^uebungen(?:\/text\/([^/]+))?$/, () => import('./ui/uebungen.js')], [/^stimmen$/, () => import('./ui/tuner.js')], [/^instrumente(?:\/([^/]+))?$/, () => import('./ui/instruments.js')], [/^mehr$/, () => import('./ui/more.js')], [/^plan(?:\/(tag|woche|tagebuch|ziele))?$/, () => import('./ui/plan.js')], [/^programm\/([^/]+)$/, () => import('./ui/program.js')], [/^geteilt$/, async () => { sessionStorage.setItem('oeffne', 'geteilt'); history.replaceState(null, '', '#/stuecke'); return import('./ui/library.js'); }], [/^stuecke$/, () => import('./ui/library.js')], [/^$/, () => import('./ui/home.js')],
];
function drawNav(path) {
  const list = isExpert() ? NAV : EASY; const first = path.split('/')[0]; const home = /^(stueck|programm|geteilt)$/.test(first) ? 'stuecke' : isExpert() ? { abgleich: 'mehr', onedrive: 'stuecke', uebungen: 'stuecke', mischen: 'stuecke', fortschritt: '', plan: '', heute: '' }[first] ?? first : { uebungen: 'mehr', mischen: 'mehr', fortschritt: 'mehr', plan: 'mehr', abgleich: 'mehr', onedrive: 'stuecke', instrumente: 'mehr' }[first] ?? first; const here = list.find(([p]) => p === home) || NAV[0];
  document.body.dataset.area = (NAV.find(([p]) => p === first) || here)[3]; fill(document.getElementById('nav'), ...list.map((n) => h('a.a-' + n[3] + (n === here ? '.on' : ''), { href: '#/' + n[0], 'aria-label': n[1], title: n[1], 'aria-current': n === here ? 'page' : null }, h('span.ni', icon(n[2])), h('span.nl', n[1]))));
}
async function route() {
  const path = location.hash.replace(/^#\/?/, '').split('?')[0]; const my = ++token; document.body.classList.remove('full'); try { await leave?.(); } catch (e) { console.error(e); } leave = null;
  drawNav(path);
  for (const [re, load] of routes) { const m = re.exec(path); if (!m) continue; try { const mod = await load(); if (my !== token) return; const host = h('div', { style: 'display:contents' }); fill(view, host); view.scrollTop = 0; /* eigenes Feld je Seite: Wird beim Laden schon weitergetippt, erscheint nichts doppelt */ const off = await mod.mount(host, ...m.slice(1)); if (my !== token) { off?.(); return; } leave = off || null; } catch (e) { console.error(e); fill(view, h('div.page', h('h1', 'Das hat nicht geklappt'), h('p', String(e.message || e)), h('a.btn', { href: '#/' }, 'Zum Start'))); } return; }
  location.hash = '#/';
}
/** Am PC: Dateien hineinziehen oder einen Screenshot mit Strg+V einfügen, auf Start und Stückeliste */
const mayTake = () => /^(#\/?(stuecke)?)?$/.test(location.hash) && !document.querySelector('dialog[open]');
async function takeFiles(e, files) { if (!files.length || !mayTake()) return; e.preventDefault(); const l = [...files]; await (await import('./shared.js')).giveShared(l); if (location.hash === '#/geteilt') route(); else location.hash = '#/geteilt'; }
addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }); addEventListener('drop', (e) => { if (e.dataTransfer?.files.length) { e.preventDefault(); takeFiles(e, e.dataTransfer.files); } });
addEventListener('paste', (e) => { if (!e.target.closest?.('input,textarea')) takeFiles(e, e.clipboardData?.files || []); });
/** Geräte über OneDrive abgleichen: beim Öffnen und bei jeder Rückkehr auf Start oder Stückeliste, nie während geübt oder bearbeitet wird */
let synced = 0; const calm = () => mayTake() && !document.hidden && !A.player?.running;
async function autoSync(gap = 60e3) {
  if (!auto() || !navigator.onLine || Date.now() - synced < gap) return; synced = Date.now();
  try { const l = (await sync(() => {}, calm)).map(fresh); if (!l.length) return; if (calm()) await route(); for (const r of l) if (r.gone.length || r.count.doppelt) await (await import('./ui/abgleich.js')).showSync(r); else if (r.count.neu + r.count.geaendert + r.count.vereint + r.count.sitzungen) toast(`Abgeglichen mit: ${r.name}`); } catch (e) { console.warn(e); if (e.login && calm()) loginTip(); }
}
/** Microsoft verlangt bei Web-Apps täglich eine neue Anmeldung: höchstens einmal je Öffnen darauf hinweisen */
let told = false; const loginTip = () => { if (told) return; told = true; const t = h('div.toast.undo', { role: 'status' }, h('span', 'OneDrive: Für den Abgleich einmal antippen.'), h('button', { onclick: async () => { t.remove(); try { await (await import('./onedrive.js')).signIn(location.hash || '#/'); } catch (e) { toast(e.message, true); } } }, 'Anmelden')); document.getElementById('toasts').append(t); setTimeout(() => t.remove(), 12000); };
addEventListener('hashchange', () => { if (mayTake()) autoSync(); }); addEventListener('visibilitychange', () => autoSync(document.hidden ? 15e3 : 60e3)); addEventListener('online', () => autoSync());
addEventListener('hashchange', route); addEventListener('modus', () => drawNav(location.hash.replace(/^#\/?/, '').split('?')[0])); addEventListener('unhandledrejection', (e) => { console.error(e.reason); toast('Fehler: ' + (e.reason?.message || e.reason), true); });
await Promise.race([Promise.all(['400 20px Bravura', '400 12px Academico'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
A.a4 = await setting('a4', 443).catch(() => 443); A.level = await setting('laut', 100).catch(() => 100); setExpert(await setting('experte', false).catch(() => false)); await startFresh().catch((e) => console.warn(e)); await renamePieces().catch((e) => console.error(e)); const problem = offered() && /[?&](code|error)=/.test(location.search) ? await comeBack() : ''; route(); if (problem) toast(problem, true); sayUpdated(); initOffline(); persist(); autoSync();
