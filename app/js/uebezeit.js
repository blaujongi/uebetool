// Misst, wie lange das Metronom läuft, und legt es je Tag ab (Einstellung „zeit:JJJJ-MM-TT“). Das Übetagebuch liest es von dort.
import { all, get, saveSetting, setting } from './store.js'; import { dayKey } from './core/plan.js'; import { uid } from './core/model.js';
export const KEY = 'zeit:'; let run = null; let chain = Promise.resolve();
const write = (x) => { if (x.secs < 3) return chain; const s = { id: x.id, at: x.at, secs: Math.round(x.secs) }; const day = dayKey(new Date(x.at)); chain = chain.then(async () => { const v = (await get('settings', KEY + day))?.v || { l: [] }; const inst = v.inst || await setting('meinInst', null); v.l = [...v.l.filter((y) => y.id !== s.id), s]; await saveSetting(KEY + day, { ...v, ...(inst ? { inst } : {}) }); }).catch((e) => console.error(e)); return chain; };
export const uhr = {
  begin() { uhr.end(); const t = Date.now(); run = { id: uid('mz'), at: t, last: t, saved: t, secs: 0 }; },
  /** Bei jedem Takt des Taktgebers. Stand das Gerät still, zählt die Lücke nicht; um Mitternacht beginnt der neue Tag. */
  beat() { if (!run) return; const t = Date.now(); if (t - run.last > 5000 || t < run.last || dayKey(new Date(t)) !== dayKey(new Date(run.at))) { uhr.end(); uhr.begin(); return; } run.last = t; run.secs = (t - run.at) / 1000; if (t - run.saved > 15000) { run.saved = t; write(run); } },
  end() { const r = run; run = null; return r ? write(r) : chain; },
  /** Laufender Eintrag oder null */
  now: () => (run ? { id: run.id, at: run.at, secs: (run.last - run.at) / 1000 } : null),
  flush: () => (run ? write(run) : chain),
};
addEventListener('pagehide', () => uhr.flush()); document.addEventListener('visibilitychange', () => { if (document.hidden) uhr.flush(); });
/** Alles, was Übetagebuch, Ziele und Anzeige brauchen */
export async function timeData() { await chain; const days = {}; const frames = {}; const metro = {}; for (const s of await all('settings')) { if (s.id.startsWith('plan:')) days[s.id.slice(5)] = s.v; else if (s.id.startsWith('planSession:')) frames[s.id.slice(12)] = s.v; else if (s.id.startsWith(KEY)) metro[s.id.slice(KEY.length)] = s.v; } return { days, frames, metro, sessions: await all('sessions') }; }
