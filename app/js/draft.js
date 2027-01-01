// Angefangener Import: jede Seite wird sofort gespeichert und bleibt bis zum fertigen Stück erhalten, auch entfernte Seiten
import { zClear } from './erkennung/zwischen.js'; import { setting, saveSetting, putBlob, getBlob, del, get, put } from './store.js';
const KEY = 'entwurf'; const CAM = 'entwurf-kamera'; const PARK = 'entwurf-wartet'; const read = (id) => 'lesung:' + id;
/** {pages: [{id, blob}], gone: [[{id, i}]], pre} – gone: entfernte Seiten je Schritt mit ihrer alten Stelle */
/** Nur eine Aufnahme ist offen. Seiten für ein anderes Stück warten so lange und kommen danach von selbst wieder */
let line = Promise.resolve(); const next = () => (line = line.catch(() => {}).then(take));
async function take() { const d = await setting(KEY, null); if (d?.pages?.length) return d; const l = await setting(PARK, []); if (!l.length) return d; const x = l.pop(); if (l.length) await saveSetting(PARK, l); else await del('settings', PARK); await saveSetting(KEY, x); return x; }
/** Neue Seiten gehören zu einem vorhandenen Stück. an: {id, k, neu} */
export async function bindDraft(an) { let d = await setting(KEY, null); if (d?.pages?.length && d.an?.id !== an.id) { await saveSetting(PARK, [...await setting(PARK, []), { ...d, run: 0 }]); d = null; } await saveSetting(KEY, { pages: [], gone: [], nos: {}, lage: {}, ...d, pre: {}, run: 0, an: { ...d?.an, ...an }, at: Date.now() }); }
/** keep: Das Stück bleibt zugeordnet, auch wenn noch keine Seite da ist */
export async function loadDraft(keep = false) {
  const d = keep ? await setting(KEY, null) : await next(); if (d && !keep && !d.pages?.length) d.an = null; const out = { pages: [], gone: d?.gone || [], pre: { title: '', subtitle: '', composer: '', ...d?.pre }, run: d?.run || 0, nos: d?.nos || {}, lage: d?.lage || {}, an: d?.an || null, skip: d?.skip || [] };
  for (const id of d?.pages || []) { const blob = await getBlob(id); if (blob) out.pages.push({ id, blob }); } return out;
}
export const draftCount = async () => (await next())?.pages?.length || 0;
/** Wurde etwas unterbrochen? run: Erkennung lief (nach sechs Anläufen ohne Fortschritt nicht mehr von selbst), cam: Kamera war offen */
export async function draftInterrupted() { const d = await setting(KEY, null); const c = await setting(CAM, 0); const cam = c?.t || c; if (cam) await saveSetting(CAM, 0); if (c?.an && cam > Date.now() - 30 * 60000) await bindDraft(c.an); return { run: !!d?.pages?.length && d.run > 0 && d.run < 7, cam: cam > Date.now() - 30 * 60000 }; }
/** Merken, dass die Kamera offen ist: Bei knappem Speicher schließt Android die App dabei, und das Foto kommt nie an */
export const cameraOpen = (on, an = null) => saveSetting(CAM, on ? (an ? { t: Date.now(), an } : Date.now()) : 0);
/** run: 0 = Erkennung läuft nicht, sonst Zahl der Anläufe ohne neuen Fortschritt */
export const saveDraft = (d) => saveSetting(KEY, { pages: d.pages.map((p) => p.id), gone: d.gone, pre: d.pre, nos: d.nos || {}, lage: Object.fromEntries(d.pages.filter((p) => d.lage?.[p.id]).map((p) => [p.id, 1])), run: d.run || 0, an: d.an || null, skip: d.skip || [], at: Date.now() });
export const draftPage = async (blob) => ({ id: await putBlob(blob), blob });
/** Erkennungsergebnis je Seite behalten, damit nach einer Unterbrechung nichts doppelt gelesen wird. v: Fassung der Erkennung */
export const savedReading = async (id, all) => { const r = (await get('settings', read(id)))?.v; return all.includes(r?.fassung) ? r : null; }; export const saveReading = (id, r, v) => put('settings', { id: read(id), v: { ...r, fassung: v } });
/** Stück ist gespeichert: Entwurf leeren. Die Bilder der verwendeten Seiten gehören jetzt zum Stück. */
export async function finishDraft(d) { await zClear(); await del('settings', KEY); await del('settings', CAM); for (const p of d.pages) await del('settings', read(p.id)); for (const x of d.gone.flat()) { await del('blobs', x.id); await del('settings', read(x.id)); } }
/** Nur die ersten Seiten sind im Stück gelandet: Der Rest bleibt liegen, gemerkt ist auch, an welches Stück er gehört (an: {id, k}) */
export async function keepRest(d, used, an) { for (const p of used) await del('settings', read(p.id)); d.pages = d.pages.filter((p) => !used.includes(p)); d.an = an; d.run = 0; await saveDraft(d); }
export const isDraftSetting = (s) => s.id === KEY || s.id === CAM || s.id === PARK || s.id.startsWith('lesung:');
