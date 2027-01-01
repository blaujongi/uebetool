// Angefangener Import: jede Seite wird sofort gespeichert und bleibt bis zum fertigen Stück erhalten, auch entfernte Seiten
import { zClear } from './erkennung/zwischen.js'; import { setting, saveSetting, putBlob, getBlob, del, get, put } from './store.js';
const KEY = 'entwurf'; const CAM = 'entwurf-kamera'; const read = (id) => 'lesung:' + id;
/** {pages: [{id, blob}], gone: [[{id, i}]], pre} – gone: entfernte Seiten je Schritt mit ihrer alten Stelle */
export async function loadDraft() {
  const d = await setting(KEY, null); const out = { pages: [], gone: d?.gone || [], pre: { title: '', subtitle: '', composer: '', ...d?.pre }, run: d?.run || 0, nos: d?.nos || {}, lage: d?.lage || {}, an: d?.an || null, skip: d?.skip || [] };
  for (const id of d?.pages || []) { const blob = await getBlob(id); if (blob) out.pages.push({ id, blob }); } return out;
}
export const draftCount = async () => (await setting(KEY, null))?.pages?.length || 0;
/** Wurde etwas unterbrochen? run: Erkennung lief (nach sechs Anläufen ohne Fortschritt nicht mehr von selbst), cam: Kamera war offen */
export async function draftInterrupted() { const d = await setting(KEY, null); const cam = await setting(CAM, 0); if (cam) await saveSetting(CAM, 0); return { run: !!d?.pages?.length && d.run > 0 && d.run < 7, cam: cam > Date.now() - 30 * 60000 }; }
/** Merken, dass die Kamera offen ist: Bei knappem Speicher schließt Android die App dabei, und das Foto kommt nie an */
export const cameraOpen = (on) => saveSetting(CAM, on ? Date.now() : 0);
/** run: 0 = Erkennung läuft nicht, sonst Zahl der Anläufe ohne neuen Fortschritt */
export const saveDraft = (d) => saveSetting(KEY, { pages: d.pages.map((p) => p.id), gone: d.gone, pre: d.pre, nos: d.nos || {}, lage: Object.fromEntries(d.pages.filter((p) => d.lage?.[p.id]).map((p) => [p.id, 1])), run: d.run || 0, an: d.an || null, skip: d.skip || [], at: Date.now() });
export const draftPage = async (blob) => ({ id: await putBlob(blob), blob });
/** Erkennungsergebnis je Seite behalten, damit nach einer Unterbrechung nichts doppelt gelesen wird. v: Fassung der Erkennung */
export const savedReading = async (id, all) => { const r = (await get('settings', read(id)))?.v; return all.includes(r?.fassung) ? r : null; }; export const saveReading = (id, r, v) => put('settings', { id: read(id), v: { ...r, fassung: v } });
/** Stück ist gespeichert: Entwurf leeren. Die Bilder der verwendeten Seiten gehören jetzt zum Stück. */
export async function finishDraft(d) { await zClear(); await del('settings', KEY); await del('settings', CAM); for (const p of d.pages) await del('settings', read(p.id)); for (const x of d.gone.flat()) { await del('blobs', x.id); await del('settings', read(x.id)); } }
/** Nur die ersten Seiten sind im Stück gelandet: Der Rest bleibt liegen, gemerkt ist auch, an welches Stück er gehört (an: {id, k}) */
export async function keepRest(d, used, an) { for (const p of used) await del('settings', read(p.id)); d.pages = d.pages.filter((p) => !used.includes(p)); d.an = an; d.run = 0; await saveDraft(d); }
export const isDraftSetting = (s) => s.id === KEY || s.id === CAM || s.id.startsWith('lesung:');
