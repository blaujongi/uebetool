// OneDrive direkt aus dem Browser: Anmeldung bei Microsoft (Code mit PKCE, ohne eigenen Server), Notenordner lesen, Geräte abgleichen
import { random, challenge, claims, entries, print, STAND } from './core/onedrive.js'; import { PARTS } from './core/abgleich.js'; import { setting, saveSetting, getBlob, putBlob } from './store.js'; import { state, absorb, wanted, blobsOf, me } from './abgleich.js';
/** Anwendungs-ID aus der Registrierung bei Microsoft. Sie ist öffentlich und kein Geheimnis. Leer: OneDrive wird nirgends angeboten. */
export const CLIENT = '';
const LOGIN = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/'; const GRAPH = 'https://graph.microsoft.com/v1.0'; const SCOPE = 'openid profile offline_access Files.Read Files.ReadWrite.AppFolder'; const ROOT = '/me/drive/special/approot';
/** Der Zugang liegt bewusst nicht bei den Stücken: Er kommt so nie in eine Sicherung und nie auf ein anderes Gerät */
const box = (k) => ({ get: () => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (v) => (v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k)) }); const key = box('onedrive'); const trip = box('onedriveWeg'); const memo = box('onedriveStand');
const here = () => document.baseURI.split(/[?#]/)[0].replace(/index\.html$/, '');
export const offered = () => !!CLIENT; export const connected = () => !!CLIENT && !!key.get(); export const account = () => key.get()?.name || ''; export const lastSync = () => memo.get()?.last || 0; export const auto = () => !!CLIENT && !!key.get()?.auto;
export const setAuto = (on) => { const k = key.get(); if (k) key.set({ ...k, auto: on }); };
export function signOut() { key.set(null); memo.set(null); }
/** Neu anmelden nötig: Microsoft verlangt das bei Web-Apps spätestens nach 24 Stunden, meist ohne Kennwort */
export class NeedLogin extends Error { constructor() { super('Bitte einmal neu bei OneDrive anmelden.'); this.login = true; } }
export async function signIn(back = '#/onedrive') {
  if (!navigator.onLine) throw new Error('Zum Anmelden brauchst du Internet.'); const verifier = random(48); const st = random(16); trip.set({ verifier, state: st, back, at: Date.now() }); const q = new URLSearchParams({ client_id: CLIENT, response_type: 'code', redirect_uri: here(), scope: SCOPE, state: st, code_challenge: await challenge(verifier), code_challenge_method: 'S256' }); const hint = key.get()?.name; if (hint) q.set('login_hint', hint); location.assign(LOGIN + 'authorize?' + q);
}
async function token(body) {
  let r; try { r = await fetch(LOGIN + 'token', { method: 'POST', body: new URLSearchParams({ client_id: CLIENT, scope: SCOPE, ...body }) }); } catch { throw new Error('Keine Verbindung zu Microsoft.'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) { if (d.error === 'invalid_grant' || d.error === 'interaction_required') { const k = key.get(); if (k) key.set({ ...k, access: '', refresh: '' }); throw new NeedLogin(); } throw new Error('Microsoft hat die Anmeldung abgelehnt: ' + (d.error_description || d.error || r.status).split(/[\r\n]/)[0]); }
  const old = key.get(); const k = { auto: true, ...old, access: d.access_token, until: Date.now() + (d.expires_in - 120) * 1000, refresh: d.refresh_token || old?.refresh }; if (d.id_token) k.name = claims(d.id_token).preferred_username || k.name; key.set(k); return k.access;
}
/** Rückkehr von Microsoft: Adresse aufräumen und Zugang holen. Ergebnis: Meldung bei einem Fehler, sonst '' */
export async function comeBack() {
  const q = new URLSearchParams(location.search); const t = trip.get(); trip.set(null); const good = t && t.state === q.get('state') && Date.now() - t.at < 30 * 60e3; history.replaceState(null, '', here() + (good ? t.back : location.hash)); if (!good) return '';
  if (q.get('error')) return q.get('error') === 'access_denied' ? 'Die Anmeldung wurde abgebrochen.' : 'Microsoft meldet: ' + (q.get('error_description') || q.get('error')).split(/[\r\n]/)[0];
  try { await token({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: here(), code_verifier: t.verifier }); return ''; } catch (e) { return e.message; }
}
let renewing = null; const access = async (fresh) => { const k = key.get(); if (!k) throw new NeedLogin(); if (!fresh && k.access && k.until > Date.now()) return k.access; if (!k.refresh) throw new NeedLogin(); renewing ||= token({ grant_type: 'refresh_token', refresh_token: k.refresh }).finally(() => { renewing = null; }); return renewing; };
async function graph(path, o = {}, n = 0) {
  const t = await access(n === 1); let r; try { r = await fetch(path.startsWith('https:') ? path : GRAPH + path, { ...o, headers: { ...o.headers, authorization: 'Bearer ' + t } }); } catch { throw new Error('OneDrive ist gerade nicht erreichbar. Prüfe die Internetverbindung.'); }
  if (r.status === 401) { if (n < 1) return graph(path, o, 1); throw new NeedLogin(); } if ((r.status === 429 || r.status === 503) && n < 4) { await new Promise((ok) => setTimeout(ok, Math.min(20, +r.headers.get('retry-after') || 3) * 1000)); return graph(path, o, Math.max(2, n + 1)); }
  if (r.status === 404) return null; if (r.status === 507) throw new Error('Dein OneDrive ist voll.'); if (!r.ok) throw new Error(`OneDrive meldet einen Fehler (${r.status}).`); return r.status === 204 ? {} : r.json();
}
async function children(path) { const out = []; let u = path; while (u) { const d = await graph(u); if (!d) return null; out.push(...d.value); u = d['@odata.nextLink']; } return out; }
const PICK = '$top=200&$select=id,name,size,folder,file,remoteItem,lastModifiedDateTime';
const at = (id) => (id ? `/me/drive/items/${encodeURIComponent(id)}` : '/me/drive/root');
export async function listFolder(id) { const l = await children(`${at(id)}/children?${PICK}`); if (!l) throw new Error('Diesen Ordner gibt es nicht mehr.'); return entries(l); }
export const searchFolder = async (id, q) => entries((await children(`${at(id)}/search(q='${encodeURIComponent(q.replace(/'/g, "''"))}')?${PICK}`)) || []);
/** Der Inhalt kommt über eine kurzlebige Adresse ohne Ausweis; der direkte Weg ist im Browser gesperrt */
async function load(item) { const d = await graph(item); if (!d) return null; let r; try { r = await fetch(d['@microsoft.graph.downloadUrl']); } catch { r = null; } if (!r?.ok) throw new Error('Die Datei ließ sich nicht laden. Versuche es noch einmal.'); return r.blob(); }
export async function loadFile(x) { const b = await load(at(x.id)); if (!b) throw new Error('Diese Datei gibt es nicht mehr.'); return new File([b], x.name, { type: b.type }); }
export const noteFolder = () => setting('notenordner', null); export const setNoteFolder = (trail) => saveSetting('notenordner', trail);

/* ---------- Abgleich: Jedes Gerät schreibt nur seine eigene Datei und liest die der anderen ---------- */
const zip = async (o) => new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('gzip'))).blob(); const unzip = async (b) => new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).json();
const pic = (id) => `${ROOT}:/bilder/${encodeURIComponent(id)}`; const save = async (path, blob) => { if (!(await graph(path + ':/content', { method: 'PUT', body: blob, headers: { 'content-type': 'application/octet-stream' } }))) throw new Error('OneDrive hat die Datei nicht angenommen.'); };
const each = async (l, f) => { const q = [...l]; await Promise.all([0, 1, 2].map(async () => { while (q.length) await f(q.shift()); })); };
let running = null;
/**
 * may(): Darf jetzt etwas in die Stücke geschrieben werden? Sonst wird nur der eigene Stand hochgeladen, der Rest kommt beim nächsten Mal.
 * Ergebnis: Liste der übernommenen Stände (wie bei absorb)
 */
export const sync = (say = () => {}, may = () => true) => { running ||= run(say, may).finally(() => { running = null; }); return running; };
async function run(say, may) {
  const was = await setting('abgleichWas', Object.keys(PARTS)); if (!was.length) return []; say('OneDrive wird gelesen …'); const m = await me(); const mine = `stand-${m.id}.json.gz`; const files = (await children(`${ROOT}/children?$top=200&$select=id,name,eTag`)) || (await graph(ROOT), []); const done = []; const mem = () => memo.get() || { seen: {} }; const parts = [...was].sort().join();
  for (const f of files) {
    if (!STAND.test(f.name) || f.name === mine) continue; const tag = `${f.eTag}|${parts}`; if (mem().seen[f.name] === tag || !may()) continue;
    const b = await load(at(f.id)); if (!b) continue; const t = await unzip(b); say(`Stand von ${t.name} wird übernommen …`); t.was = t.was.filter((x) => was.includes(x)); const want = await wanted(t); let n = 0; await each(want, async (id) => { const x = await load(pic(id)); if (x) await putBlob(new Blob([x], { type: t.types?.[id] || x.type }), id); say(`Bilder und Aufnahmen: ${++n} von ${want.length}`); });
    if (!may()) continue; const r = await absorb(t, () => null); const o = mem(); memo.set({ ...o, seen: { ...o.seen, [f.name]: tag } }); done.push(r);
  }
  const s = await state(was); s.blobIds = blobsOf(s); const sum = await print(s);
  if (mem().sum !== sum || !files.some((f) => f.name === mine)) {
    const have = new Set(((await children(`${ROOT}:/bilder:/children?$top=200&$select=name`)) || []).map((x) => x.name)); s.types = {}; const up = []; for (const id of s.blobIds) { const b = await getBlob(id); if (!b) continue; s.types[id] = b.type; if (!have.has(id)) up.push([id, b]); }
    let n = 0; await each(up, async ([id, b]) => { await save(pic(id), b); say(`Hochladen: ${++n} von ${up.length}`); }); await save(`${ROOT}:/${mine}`, await zip(s)); memo.set({ ...mem(), sum });
  }
  memo.set({ ...mem(), last: Date.now() }); return done;
}
/** Gelöschtes nur einmal nachfragen, auch wenn das andere Gerät danach noch oft einen neuen Stand schickt */
export function fresh(r) { const o = memo.get() || { seen: {} }; const asked = new Set(o.asked || []); const gone = r.gone.filter((x) => !x.sheet && !asked.has(x.id)); if (gone.length) memo.set({ ...o, asked: [...asked, ...gone.map((x) => x.id)] }); return { ...r, gone }; }
