// Dateien, die eine andere App über „Teilen“ geschickt hat. Der Offline-Speicher (sw.js) legt sie hier ab, die Stückeliste öffnet sie einmal.
export const SHARED = 'geteilt';
export async function takeShared() {
  if (!('caches' in self)) return []; const c = await caches.open(SHARED); const out = [];
  for (const q of await c.keys()) { const r = await c.match(q); const b = await r.blob(); out.push(new File([b], decodeURIComponent(r.headers.get('x-name') || 'Datei'), { type: b.type })); } await caches.delete(SHARED); return out;
}
