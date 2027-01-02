import { toast } from './ui/dom.js'; import { A } from './audio/engine.js'; import { VERSION } from './version.js';
let state = { app: 'laden', omr: false }; const subs = new Set();
export const offlineState = () => state; export const onOffline = (f) => { subs.add(f); f(state); return () => subs.delete(f); }; const set = (s) => { state = { ...state, ...s }; subs.forEach((f) => f(state)); };
let touched = false; for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { touched = true; }, { capture: true, once: true });
/** Läuft oder entsteht gerade etwas, das ein Neuladen stören würde? */
const busy = () => !!A.player?.running || document.body.classList.contains('playing') || document.body.classList.contains('nimmtauf') || /^#\/stueck\/[^/]+\/(bearbeiten|aufnahmen)/.test(location.hash) || !!document.querySelector('.play.stop,dialog[open],iframe');
/** Im Hintergrund und ohne laufende Arbeit: bereitliegende Version übernehmen. Kurz warten, damit alles gespeichert ist. */
const later = () => setTimeout(async () => { if (document.hidden && !busy()) { const reg = await navigator.serviceWorker.getRegistration(); reg?.waiting?.postMessage({ type: 'skip' }); } }, 1500);
let looked = Date.now(); addEventListener('visibilitychange', async () => { if (!navigator.serviceWorker) return; if (document.hidden) return later(); if (Date.now() - looked > 15 * 60e3 && navigator.onLine) { looked = Date.now(); (await navigator.serviceWorker.getRegistration())?.update().catch(() => {}); } });
/** Auch beim Wechsel auf die Startseite: Dort geht durch das Neuladen nichts verloren. Alle 15 Minuten wird nachgesehen. */
const CALM = /^#?\/?$/;
addEventListener('hashchange', async () => { if (!navigator.serviceWorker || !CALM.test(location.hash.replace(/^#\//, ''))) return; const reg = await navigator.serviceWorker.getRegistration().catch(() => null); if (!reg) return; if (reg.waiting) { setTimeout(() => { if (!busy() && CALM.test(location.hash.replace(/^#\//, ''))) reg.waiting?.postMessage({ type: 'skip' }); }, 300); } else if (Date.now() - looked > 15 * 60e3 && navigator.onLine) { looked = Date.now(); reg.update().catch(() => {}); } });
/** Beim Öffnen: Liegt eine neue Version bereit, gleich mit ihr starten. Höchstens ein Versuch je Fenster und Version. */
export async function startFresh() {
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => null); if (!reg?.waiting || !navigator.serviceWorker.controller || sessionStorage.getItem('wechsel') === VERSION) return; sessionStorage.setItem('wechsel', VERSION);
  await new Promise((ok) => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); reg.waiting.postMessage({ type: 'skip' }); setTimeout(ok, 4000); });
}
/** Nach einem Wechsel einmal kurz Bescheid geben */
export function sayUpdated() { const was = localStorage.version; localStorage.version = VERSION; if (was && was !== VERSION) toast(`Übetool ist aktualisiert: Version ${VERSION}. Deine Stücke sind unverändert.`); }
export async function initOffline() {
  if (!('serviceWorker' in navigator)) { set({ app: 'nicht möglich' }); return; }
  navigator.serviceWorker.addEventListener('message', ({ data, ports }) => { if (data.type === 'frei?') { ports[0].postMessage(!busy() && (!touched || document.hidden) ? 'frei' : 'belegt'); return; } if (data.type === 'ready') { const was = state.app; set({ app: 'bereit', version: data.version }); if (was === 'laden' && !localStorage.offlineSeen) { localStorage.offlineSeen = '1'; toast('Bereit für die Nutzung ohne Internet.'); } } if (data.type === 'progress') set(state.app === 'bereit' ? { update: data.done < data.total ? Math.round((data.done / data.total) * 100) : null } : { app: 'laden', done: data.done, total: data.total }); if (data.type === 'progress' && data.done >= data.total) navigator.serviceWorker.controller?.postMessage({ type: 'state' }); });
  try { const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); if (!reg) throw new Error('kein Offline-Speicher'); const ask = () => (reg.active || navigator.serviceWorker.controller)?.postMessage({ type: 'state' }); ask(); navigator.serviceWorker.ready.then(ask); const ready = (w) => { if (!navigator.serviceWorker.controller) return; document.body.classList.add('neu'); if (document.hidden) later(); void w; }; if (reg.waiting) ready(reg.waiting); reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') ready(w); }); }); let had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); had = true; }); } catch (e) { console.warn(e); set({ app: 'nicht möglich' }); }
  set({ omr: await modelsReady() });
}
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Sucht gezielt nach einer neuen Version. Ergebnis: 'neu' (bereit zum Neuladen), 'aktuell', 'offline' oder 'nein' (kein Offline-Speicher) */
export async function checkUpdate(on = () => {}) {
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => null); if (!reg) return 'nein'; if (reg.waiting) return 'neu'; on(null); if (!navigator.onLine) return 'offline';
  if (!reg.installing) { try { await reg.update(); } catch { return 'offline'; } } const w = reg.installing; if (!w) return reg.waiting ? 'neu' : 'aktuell';
  const un = onOffline((s) => { if (s.update) on(s.update); }); while (w.state === 'installing') await wait(200); un(); return w.state === 'redundant' ? 'offline' : navigator.serviceWorker.controller ? 'neu' : 'aktuell';
}
export async function applyUpdate() { const reg = await navigator.serviceWorker.getRegistration(); if (reg?.waiting) reg.waiting.postMessage({ type: 'skip' }); else location.reload(); }
const EXTRA = /omr\/tess\//; // Texterkennung für die Überschrift: nützlich, aber keine Voraussetzung
const OMR_CACHE = 'uebetool-omr-1';
async function omrFiles() { return (await fetch('omr/files.json')).json(); }
export async function modelsReady() { try { const c = await caches.open(OMR_CACHE); const have = new Set((await c.keys()).map((q) => q.url)); const need = (await omrFiles()).filter((f) => !EXTRA.test('omr/' + f.p)); return need.length > 0 && need.every((f) => have.has(new URL('omr/' + f.p, document.baseURI).href)); } catch { return false; } }
/** Lädt die Erkennung einmalig in den lokalen Speicher (danach auch ohne Internet nutzbar) */
export async function waitForModels(onStatus = () => {}) {
  if (!('caches' in self)) return; const c = await caches.open(OMR_CACHE); const files = await omrFiles(); const total = files.reduce((a, f) => a + f.s, 0); let done = 0;
  for (const f of files) { const u = new URL('omr/' + f.p, document.baseURI).href; if (!(await c.match(u))) { let r; try { r = await fetch(u); } catch { if (EXTRA.test(u)) continue; throw new Error('Die Erkennung ist noch nicht geladen. Dafür ist einmal eine Internetverbindung nötig.'); } if (!r.ok) throw new Error('Die Erkennung ließ sich nicht laden: ' + f.p); try { await c.put(u, r); } catch { throw new Error('Zu wenig freier Speicher auf dem Gerät für die Erkennung.'); } } done += f.s; onStatus({ stage: 'download', done: (done / total) * 0.1, mb: Math.round(done / 1e6) }); set({ mb: Math.round(done / 1e6) }); }
  set({ omr: true, mb: null });
}
