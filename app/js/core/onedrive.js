// OneDrive: reine Hilfen ohne Netz (Anmeldeschlüssel, Dateiarten, Vergleich des eigenen Stands)
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const random = (n = 32) => b64(crypto.getRandomValues(new Uint8Array(n)));
export const challenge = async (v) => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
/** Inhalt eines Ausweises lesen (nur für den Kontonamen, er wird nicht geprüft und für nichts anderes benutzt) */
export function claims(t) { try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))); } catch { return {}; } }
const NOTES = /\.(pdf|png|jpe?g|webp|heic|musicxml|mxl|xml|uebetool)$/i;
/** Was das Übetool öffnen kann, Ordner zuerst. Geteilte Ordner anderer Konten (remoteItem) sind mit reinem Leserecht auf das eigene OneDrive nicht erreichbar. */
export function entries(items) {
  const l = items.filter((x) => !x.remoteItem && (x.folder || NOTES.test(x.name || ''))).map((x) => ({ id: x.id, name: x.name, dir: !!x.folder, n: x.folder?.childCount, size: x.size || 0, at: x.lastModifiedDateTime }));
  const c = new Intl.Collator('de', { numeric: true, sensitivity: 'base' }); return { list: l.sort((a, b) => b.dir - a.dir || c.compare(a.name, b.name)), foreign: items.filter((x) => x.remoteItem).length };
}
export const STAND = /^stand-([\w-]+)\.json\.gz$/;
/** Prüfsumme des Inhalts. Zeitpunkt und Kenntnis anderer Geräte zählen nicht, sonst würden sich zwei Geräte endlos gegenseitig neue Stände schicken. */
export async function print(s) { const { at: _a, seen: _s, version: _v, ...rest } = s; return b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(rest)))); }
