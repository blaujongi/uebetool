// Angefangener Import: jede Seite wird sofort gespeichert und bleibt bis zum fertigen Stück erhalten, auch entfernte Seiten
import { setting, saveSetting, putBlob, getBlob, del, get, put } from './store.js';
const KEY = 'entwurf'; const read = (id) => 'lesung:' + id;
/** {pages: [{id, blob}], gone: [[{id, i}]], pre} – gone: entfernte Seiten je Schritt mit ihrer alten Stelle */
export async function loadDraft() {
  const d = await setting(KEY, null); const out = { pages: [], gone: d?.gone || [], pre: { title: '', subtitle: '', composer: '', ...d?.pre } };
  for (const id of d?.pages || []) { const blob = await getBlob(id); if (blob) out.pages.push({ id, blob }); } return out;
}
export const draftCount = async () => (await setting(KEY, null))?.pages?.length || 0;
export const saveDraft = (d) => saveSetting(KEY, { pages: d.pages.map((p) => p.id), gone: d.gone, pre: d.pre, at: Date.now() });
export const draftPage = async (blob) => ({ id: await putBlob(blob), blob });
/** Erkennungsergebnis je Seite behalten, damit nach einer Unterbrechung nichts doppelt gelesen wird. v: Fassung der Erkennung */
export const savedReading = async (id, v) => { const r = (await get('settings', read(id)))?.v; return r?.fassung === v ? r : null; }; export const saveReading = (id, r, v) => put('settings', { id: read(id), v: { ...r, fassung: v } });
/** Stück ist gespeichert: Entwurf leeren. Die Bilder der verwendeten Seiten gehören jetzt zum Stück. */
export async function finishDraft(d) { await del('settings', KEY); for (const p of d.pages) await del('settings', read(p.id)); for (const x of d.gone.flat()) { await del('blobs', x.id); await del('settings', read(x.id)); } }
export const isDraftSetting = (s) => s.id === KEY || s.id.startsWith('lesung:');
