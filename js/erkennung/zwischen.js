// Zwischenergebnisse der Notenerkennung: Schließt Android die App im Hintergrund, geht es danach fast an derselben Stelle weiter.
let dbp; const NAME = 'uebetool-lesen';
const db = () => (dbp ||= new Promise((ok, no) => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore('z'); r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; ok(r.result); }; r.onerror = () => no(r.error); }));
const tx = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('z', mode); const r = f(t.objectStore('z')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
// Fehler hier (etwa voller Speicher) dürfen die Erkennung nie aufhalten
export const zGet = (k) => tx('readonly', (o) => o.get(k)).catch(() => undefined);
export const zPut = (k, v) => tx('readwrite', (o) => o.put(v, k)).catch(() => {});
export const zClear = () => tx('readwrite', (o) => o.clear()).catch(() => {});
export async function hash(a) { const b = await crypto.subtle.digest('SHA-1', a.buffer ? new Uint8Array(a.buffer, a.byteOffset, a.byteLength) : a); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
