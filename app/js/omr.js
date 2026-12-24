// Austauschbare Notenerkennung. Voreinstellung: vollständig auf dem Gerät (homr). Betreiber können in config.json einen eigenen Dienst eintragen.
let worker = null; let cfg = null;
export async function omrConfig() { cfg ||= await fetch('config.json').then((r) => r.json()).catch(() => ({})); return cfg; }
export const OMR_MB = 218;
export async function recognise(blob, onStatus, useServer = false, voices = 0) {
  if (useServer) { const { omrUrl } = await omrConfig(); const r = await fetch(omrUrl, { method: 'POST', headers: { 'content-type': blob.type }, body: blob }); if (!r.ok) throw new Error(`Der Erkennungsdienst antwortet nicht (${r.status}).`); return r.json(); }
  const { waitForModels } = await import('./offline.js'); await waitForModels(onStatus); worker ||= new Worker(new URL('./erkennung/worker.js', import.meta.url), { type: 'module' });
  const image = await blob.arrayBuffer(); const w = worker; return new Promise((ok0, no0) => { let staffs = 0; let last = Date.now();
    // Nach langer Pause im Hintergrund antwortet die Erkennung manchmal nicht mehr: dann neu starten, gelesene Zeilen sind gemerkt
    const seen = () => { if (!document.hidden) last = Date.now(); }; document.addEventListener('visibilitychange', seen); const iv = setInterval(() => { if (worker !== w) return end(); if (!document.hidden && Date.now() - last > 240000) { releaseOmr(); const e = new Error('Die Erkennung antwortet nicht mehr.'); e.stuck = true; no(e); } }, 5000); const end = () => { clearInterval(iv); document.removeEventListener('visibilitychange', seen); }; const ok = (v) => { end(); ok0(v); }; const no = (e) => { end(); no0(e); }; worker.onerror = (e) => { worker.terminate(); worker = null; no(new Error('Die Erkennung konnte nicht starten. ' + (e.message || 'Eventuell reicht der Arbeitsspeicher nicht.'))); }; worker.onmessage = ({ data }) => {
    if (data.type === 'status') { if (data.stage === 'staff') staffs++; last = Date.now(); onStatus({ stage: data.stage, staffs, fresh: data.detail === 'neu' }); } else if (data.type === 'result') ok(data); else { const e = new Error(data.code === 'nostaff' ? 'Auf dem Foto wurden keine Notenzeilen gefunden. Bitte gerade von oben, hell und vollständig fotografieren.' : data.code === 'nojspi' ? data.message : 'Die Erkennung ist gescheitert. Bitte ein schärferes, helleres Foto versuchen.'); e.detail = data.message; console.error(data.message); no(e); }
  }; worker.postMessage({ image, voices }, [image]); });
}
/** Speicher nach dem Import freigeben */
export const releaseOmr = () => { worker?.terminate(); worker = null; };
