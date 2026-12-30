// Austauschbare Notenerkennung. Voreinstellung: vollständig auf dem Gerät (homr). Betreiber können in config.json einen eigenen Dienst eintragen.
import { giveUp, single } from './kerne.js'; import { Stall } from './lesezeit.js'; import { zGet, zPut } from './erkennung/zwischen.js'; import { READERS } from './version.js';
/** Stillstand in einer Notenzeile zählen; nach dem dritten lässt die Erkennung diese Zeile aus (erkennung/ort_shim.py) */
async function countStall() { const z = `${READERS[0]}:z:n:`; const k = await zGet(z + 'last'); if (k) await zPut(z + k, String((+(await zGet(z + k)) || 0) + 1)); }
let worker = null; let cfg = null;
export async function omrConfig() { cfg ||= await fetch('config.json').then((r) => r.json()).catch(() => ({})); return cfg; }
export const OMR_MB = 218;
export async function recognise(blob, onStatus, useServer = false, voices = 0) {
  if (useServer) { const { omrUrl } = await omrConfig(); const r = await fetch(omrUrl, { method: 'POST', headers: { 'content-type': blob.type }, body: blob }); if (!r.ok) throw new Error(`Der Erkennungsdienst antwortet nicht (${r.status}).`); return r.json(); }
  const { waitForModels } = await import('./offline.js'); await waitForModels(onStatus); worker ||= single() ? new Worker(new URL('./erkennung/worker.js?einer', import.meta.url), { type: 'module' }) : new Worker(new URL('./erkennung/worker.js', import.meta.url), { type: 'module' });
  const image = await blob.arrayBuffer(); const w = worker; return new Promise((ok0, no0) => { let staffs = 0; const guard = new Stall(Date.now(), !document.hidden);
    // Nach langer Pause im Hintergrund antwortet die Erkennung manchmal nicht mehr: dann neu starten, gelesene Zeilen sind gemerkt
    const seen = () => guard.tick(Date.now(), !document.hidden); document.addEventListener('visibilitychange', seen); const iv = setInterval(() => { if (worker !== w) return end(); seen(); if (guard.stuck && !document.hidden) { releaseOmr(); if (!guard.paused) giveUp(); const e = new Error('Die Erkennung antwortet nicht mehr.'); e.stuck = true; countStall().finally(() => no(e)); } }, 5000); const end = () => { clearInterval(iv); document.removeEventListener('visibilitychange', seen); }; const ok = (v) => { end(); ok0(v); }; const no = (e) => { end(); no0(e); }; worker.onerror = (e) => { worker.terminate(); worker = null; const x = new Error('Die Erkennung konnte nicht starten. ' + (e.message || 'Eventuell reicht der Arbeitsspeicher nicht.')); x.stuck = giveUp(); no(x); }; worker.onmessage = ({ data }) => {
    if (data.type === 'status') { if (data.stage === 'staff') staffs++; guard.beat(Date.now(), !document.hidden, data.stage === 'segment' || data.stage === 'staff'); onStatus({ stage: data.stage, staffs, fresh: data.detail === 'neu' }); } else if (data.type === 'result') ok(data); else { const e = new Error(data.code === 'nostaff' ? 'Auf dem Foto wurden keine Notenzeilen gefunden. Bitte gerade von oben, hell und vollständig fotografieren.' : data.code === 'nojspi' ? data.message : 'Die Erkennung ist gescheitert. Bitte ein schärferes, helleres Foto versuchen.'); e.detail = data.message; console.error(data.message); if (data.code === 'fail' && giveUp()) { e.stuck = true; releaseOmr(); } else e.page = data.code !== 'nojspi'; no(e); }
  }; worker.postMessage({ image, voices }, [image]); });
}
/** Speicher nach dem Import freigeben */
export const releaseOmr = () => { worker?.terminate(); worker = null; };
