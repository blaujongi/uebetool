// Dateien, die eine andere App über „Teilen“ geschickt hat. Der Offline-Speicher (sw.js) legt sie hier ab, die Stückeliste öffnet sie einmal.
export const SHARED = 'geteilt';
export async function takeShared() {
  if (!('caches' in self)) return []; const c = await caches.open(SHARED); const out = [];
  for (const q of await c.keys()) { const r = await c.match(q); const b = await r.blob(); out.push(new File([b], decodeURIComponent(r.headers.get('x-name') || 'Datei'), { type: b.type })); } await caches.delete(SHARED); return Promise.all(out.map(tidy));
}
/** Am PC hineingezogene oder eingefügte Dateien gehen denselben Weg */
export async function giveShared(files) { await caches.delete(SHARED); const c = await caches.open(SHARED); for (const [i, x] of files.entries()) await c.put(new URL('geteilt/' + i, document.baseURI).href, new Response(x, { headers: { 'content-type': x.type || 'application/octet-stream', 'x-name': encodeURIComponent(x.name || 'Datei') } })); }

const KINDS = { pdf: ['application/pdf', 'pdf'], png: ['image/png', 'png'], jpg: ['image/jpeg', 'jpg'], webp: ['image/webp', 'webp'], heic: ['image/heic', 'heic'], uebetool: ['application/zip', 'uebetool'], mxl: ['application/vnd.recordare.musicxml', 'mxl'], xml: ['application/vnd.recordare.musicxml+xml', 'musicxml'] };
/** Art am Inhalt erkennen: Android nennt oft weder Endung noch richtigen Typ. Ergebnis: Schlüssel aus KINDS oder '' */
export async function kindOf(f) {
  const b = new Uint8Array(await f.slice(0, 1024).arrayBuffer()); const s = new TextDecoder('latin1').decode(b); const zip = async () => new TextDecoder('latin1').decode(await f.arrayBuffer());
  if (s.includes('%PDF-')) return 'pdf'; if (s.slice(1, 4) === 'PNG') return 'png'; if (b[0] === 0xff && b[1] === 0xd8) return 'jpg'; if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'webp'; if (/^ftyp(hei|hev|mif)/.test(s.slice(4))) return 'heic';
  if (s.startsWith('PK')) { const t = await zip(); return t.includes('uebetool.json') ? 'uebetool' : t.includes('META-INF/container.xml') || /\.(musicxml|xml)/.test(t) ? 'mxl' : ''; }
  const t = b[0] === 0xff || b[0] === 0xfe ? s.replace(/\0/g, '') : s; return /<score-(partwise|timewise)|<!DOCTYPE score-/.test(t) ? 'xml' : '';
}
async function tidy(f) { const k = await kindOf(f).catch(() => ''); if (!k) return f; const [type, end] = KINDS[k]; const same = { jpg: /\.jpe?g$/i, xml: /\.(musicxml|xml)$/i, uebetool: /\.(uebetool|zip)$/i }[k] || new RegExp(`\\.${end}$`, 'i'); return new File([f], same.test(f.name) ? f.name : `${f.name}.${end}`, { type }); }
