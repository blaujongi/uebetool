// Lokaler Speicher (IndexedDB). Schemaänderungen nur additiv; upgrade() übernimmt vorhandene Daten.
export const DB_VERSION = 1; let dbp;
const STORES = ['pieces', 'blobs', 'profiles', 'settings', 'folders', 'programs', 'sessions'];
export function db() {
  dbp ||= new Promise((ok, no) => { const r = indexedDB.open('uebetool', DB_VERSION); r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); }; r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('Bitte andere geöffnete Übetool-Fenster schließen.')); });
  return dbp;
}
const tx = async (s, mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(s, mode); const r = f(t.objectStore(s)); t.oncomplete = () => ok(r?.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error || new Error('Speichern abgebrochen')); }); };
export const get = (s, id) => tx(s, 'readonly', (o) => o.get(id)); export const all = (s) => tx(s, 'readonly', (o) => o.getAll());
export const put = (s, v) => tx(s, 'readwrite', (o) => o.put(v)); export const del = (s, id) => tx(s, 'readwrite', (o) => o.delete(id));
export async function putBlob(blob, id = 'b' + crypto.randomUUID()) { await put('blobs', { id, blob, type: blob.type, at: Date.now() }); return id; }
export const getBlob = async (id) => (await get('blobs', id))?.blob;
export async function setting(id, def) { return (await get('settings', id))?.v ?? def; } export const saveSetting = (id, v) => put('settings', { id, v });
export async function persist() { try { return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch { return false; } }
