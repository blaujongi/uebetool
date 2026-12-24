import { h, fill, icon, toast } from './ui/dom.js'; import { persist, setting } from './store.js'; import { A } from './audio/engine.js'; import { initOffline } from './offline.js';
const NAV = [['', 'Stücke', 'book'], ['werkzeuge', 'Werkzeuge', 'tool'], ['instrumente', 'Instrumente', 'horn'], ['mehr', 'Mehr', 'more']];
const view = document.getElementById('view'); let leave = null; let token = 0;
const routes = [
  [/^stueck\/([^/]+)(?:\/(\w+))?$/, () => import('./ui/piece.js')], [/^werkzeuge$/, () => import('./ui/tools.js')], [/^instrumente(?:\/([^/]+))?$/, () => import('./ui/instruments.js')], [/^mehr$/, () => import('./ui/more.js')], [/^programm\/([^/]+)$/, () => import('./ui/program.js')], [/^$/, () => import('./ui/library.js')],
];
async function route() {
  const path = location.hash.replace(/^#\/?/, '').split('?')[0]; const my = ++token; document.body.classList.remove('full'); try { await leave?.(); } catch (e) { console.error(e); } leave = null;
  fill(document.getElementById('nav'), ...NAV.map(([p, l, i]) => h('a' + (p === path.split('/')[0] || (!p && /^(stueck|programm)/.test(path)) ? '.on' : ''), { href: '#/' + p }, icon(i), l)));
  for (const [re, load] of routes) { const m = re.exec(path); if (!m) continue; try { const mod = await load(); if (my !== token) return; fill(view, ); view.scrollTop = 0; const off = await mod.mount(view, ...m.slice(1)); if (my !== token) { off?.(); return; } leave = off || null; } catch (e) { console.error(e); fill(view, h('div.page', h('h1', 'Das hat nicht geklappt'), h('p', String(e.message || e)), h('a.btn', { href: '#/' }, 'Zu den Stücken'))); } return; }
  location.hash = '#/';
}
addEventListener('hashchange', route); addEventListener('unhandledrejection', (e) => { console.error(e.reason); toast('Fehler: ' + (e.reason?.message || e.reason), true); });
await Promise.race([Promise.all(['400 20px Bravura', '400 12px Academico'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
A.a4 = await setting('a4', 440).catch(() => 440); route(); initOffline(); persist();
