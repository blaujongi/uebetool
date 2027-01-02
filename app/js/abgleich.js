// Abgleich: eigenen Stand sammeln, fremden übernehmen, als Datei oder direkt von Gerät zu Gerät (WebRTC, ohne Server)
import { all, get, put, del, getBlob, putBlob, setting, saveSetting } from './store.js'; import { deletePiece, upgradePiece, blobIds } from './data.js'; import { digest, keepParts, pending, plan, partOf, packSdp, unpackSdp, sameNet, PARTS } from './core/abgleich.js'; import { baseName } from './core/naming.js'; import { dayKey } from './core/plan.js'; import { VERSION } from './version.js'; import { uid } from './core/model.js';
export const FORMAT = 1; const KEY = 'abgleich:';
export async function me() { let m = await setting('geraet', null); if (!m) { m = { id: uid('g') + Math.random().toString(36).slice(2, 8), name: Math.min(screen.width, screen.height) < 500 ? 'Handy' : /Android|iPad|Mobile/i.test(navigator.userAgent) ? 'Tablet' : 'PC' }; await saveSetting('geraet', m); } return m; }
export const rename = async (name) => saveSetting('geraet', { ...await me(), name });
export const peers = async () => (await all('settings')).filter((s) => s.id.startsWith(KEY)).map((s) => s.v).sort((a, b) => b.last - a.last);
const blobsOf = (s) => [...new Set([...(s.pieces || []).flatMap(blobIds), ...(s.profiles || []).flatMap((p) => (p.own || []).map((o) => o.blob))].filter(Boolean))];
/** Eigener Stand der gewählten Teile */
export async function state(was) {
  const m = await me(); const on = (p) => was.includes(p); const [pieces, sessions, folders, programs, profiles, settings] = await Promise.all(['pieces', 'sessions', 'folders', 'programs', 'profiles', 'settings'].map(all));
  return { ...m, version: VERSION, format: FORMAT, at: Date.now(), was, pieces: on('noten') ? pieces.map(upgradePiece) : [], sessions: on('plan') ? sessions : [], folders: on('noten') ? folders : [], programs: on('noten') ? programs : [], profiles: on('geraete') ? profiles : [], settings: Object.fromEntries(settings.filter((s) => on(partOf(s.id))).map((s) => [s.id, s.v])), seen: Object.fromEntries((await peers()).map((p) => [p.id, p.stand])) };
}
const check = (t, m) => { if (!t?.id || !Array.isArray(t.was)) throw new Error('Das ist keine Abgleich-Datei.'); if (t.format > FORMAT) throw new Error('Das andere Gerät hat eine neuere Version. Bitte hier zuerst das Übetool aktualisieren.'); if (t.id === m.id) throw new Error('Diese Datei stammt von diesem Gerät. Lies sie auf dem anderen ein.'); };
/** Fremden Stand übernehmen. blob(id) liefert mitgeschickte Bilder und Aufnahmen. final: danach haben beide denselben Stand */
export async function absorb(t, blob) {
  const m = await me(); check(t, m); const h = await state(t.was); const mineOf = (await get('settings', KEY + t.id))?.v; const r = plan(h, t, [mineOf?.stand, t.seen?.[m.id]]); let missing = 0;
  for (const id of blobsOf({ pieces: r.put.pieces, profiles: r.put.profiles })) if (!(await get('blobs', id))) { const b = await blob(id); if (b) await putBlob(b, id); else missing++; }
  for (const [s, l] of Object.entries(r.put)) for (const x of l) await put(s, s === 'pieces' ? upgradePiece(x) : x); for (const [s, l] of Object.entries(r.del)) for (const id of l) await del(s, id); for (const [k, v] of Object.entries(r.settings)) await saveSetting(k, v);
  if (Object.keys(r.von).length) await saveSetting('herkunft', { ...await setting('herkunft', {}), ...r.von });
  await remember(t, digest(t)); return { ...r, missing, name: t.name, id: t.id };
}
const remember = async (t, d) => { const old = (await get('settings', KEY + t.id))?.v; const blobs = [...new Set([...(old?.blobs || []), ...(t.blobIds || blobsOf(t))])]; await saveSetting(KEY + t.id, { id: t.id, name: t.name, last: Date.now(), stand: keepParts(old?.stand, d), blobs }); };
/** Dort gelöschte Stücke auch hier löschen (nur nach Rückfrage) */
export async function dropGone(ids) { for (const id of ids) { const p = await get('pieces', id); if (p) await deletePiece(p); } }
export const forget = (id) => del('settings', KEY + id);

/* ---------- Erinnerung ---------- */
const MEMO = 'abgleichErinnerung'; const own = async () => (await all('pieces')).filter((p) => !p.ue?.gen).map((p) => ({ ...p, title: baseName(p.score) || p.title }));
const open = async (stand, ruhe) => pending(await own(), Object.fromEntries((await all('settings')).filter((s) => s.id.startsWith('plan:')).map((s) => [s.id, s.v])), stand, ruhe, dayKey());
/** Was fehlt auf einem bekannten Gerät? Ohne bekanntes Gerät erst, wenn eigene Stücke älter als ein Tag sind. → { peer, list } oder null */
export async function due() {
  const e = await setting(MEMO, {}); if (e.aus || Date.now() < (e.bis || 0)) return null; const P = await peers(); if (!P.length) { const l = await own(); if (!l.length || Math.min(...l.map((p) => p.created || Date.now())) > Date.now() - 864e5) return null; const list = await open(null, e.ruhe); return list.length ? { peer: null, list } : null; }
  for (const p of P) { const list = await open(p.stand, e.ruhe); if (list.length) return { peer: { id: p.id, name: p.name }, list }; } return null;
}
/** Diese Änderungen nicht mehr melden. heute: vor morgen früh auch keine neuen */
export async function ignore(list, heute) { const e = await setting(MEMO, {}); const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(4, 0, 0, 0); await saveSetting(MEMO, { ...e, ruhe: { ...e.ruhe, ...Object.fromEntries(list.map((x) => [x.id, x.sig])) }, bis: heute ? +d : 0 }); }
/** Nach vollem Abgleich: Was jetzt noch nur hier ist, soll so sein (zum Beispiel dort gelöscht, hier behalten) */
export async function allDone(id) { const p = (await peers()).find((x) => x.id === id); if (p) await ignore(await open(p.stand, {}), false); }
export const reminding = async () => !(await setting(MEMO, {})).aus; export const remindOn = async (on) => saveSetting(MEMO, { ...await setting(MEMO, {}), aus: !on });

/* ---------- Als Datei ---------- */
/** to: Kennung des Zielgeräts oder '' für ein neues. Bilder, die es schon hat, bleiben weg. */
export async function makeFile(was, to = '') {
  const { zipSync } = await import('../vendor/fflate.js'); const s = await state(was); const has = new Set((await peers()).find((p) => p.id === to)?.blobs || []); const files = {}; const types = {}; s.blobIds = [];
  for (const id of blobsOf(s)) { const b = await getBlob(id); if (!b) continue; s.blobIds.push(id); if (has.has(id)) continue; types[id] = b.type; files['blobs/' + id] = [new Uint8Array(await b.arrayBuffer()), { level: 0 }]; }
  files['uebetool.json'] = new TextEncoder().encode(JSON.stringify({ format: FORMAT, abgleich: s, types, pieces: [] })); return new File([zipSync(files)], `uebetool-abgleich-${s.name.replace(/[^\wäöüÄÖÜß-]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.uebetool`, { type: 'application/zip' });
}
/** d: Inhalt von uebetool.json, f: entpackte Dateien */
export const takeFile = (d, f) => absorb(d.abgleich, async (id) => { const x = f['blobs/' + id]; return x && new Blob([x], { type: d.types[id] || '' }); });

/* ---------- Direkt von Gerät zu Gerät ---------- */
const CH = 60000;
/** Fehler der Verbindung selbst, dafür zeigt die Oberfläche Abhilfe. fern: Die Adressen passen nicht zu einem gemeinsamen Netz. */
const noNet = (fern, text) => Object.assign(new Error(text || (fern ? 'Die beiden Geräte sind gerade in verschiedenen Netzen. Meist ist auf einem davon ein VPN an, oder es nutzt mobile Daten statt WLAN.' : 'Die Geräte finden sich nicht.')), { netz: true });
/** Passt ein gescannter Code? '' oder was zu tun ist. an: Kennung der eigenen Einladung, wenn eine Antwort erwartet wird */
export function codeTrouble(code, an = '') { const d = unpackSdp(code); if (!d) return 'Das ist kein vollständiger Abgleich-Code.'; if (an && d.type === 'offer') return 'Das andere Gerät zeigt seinen ersten Code. Dort „Code scannen“ antippen und den Code dieses Geräts scannen.'; if (!an && d.type === 'answer') return 'Das ist schon eine Antwort. Am anderen Gerät „Code zeigen“ antippen.'; if (an && d.an && d.an !== an) return 'Dieser Code gehört zu einem früheren Versuch. Am anderen Gerät noch einmal „Code scannen“ antippen.'; return ''; }
/** Android-Fassung (0: kein Android) und Browser. Ab Android 17 braucht Chrome die Erlaubnis für Geräte im eigenen Netz. */
export async function device() { const u = navigator.userAgentData; const v = await u?.getHighEntropyValues?.(['platformVersion']).catch(() => null); const b = u?.brands?.find((x) => !/not|chromium/i.test(x.brand)) || u?.brands?.find((x) => /chromium/i.test(x.brand)); return { os: u?.platform === 'Android' ? parseInt(v?.platformVersion, 10) || 0 : 0, platform: `${u?.platform || 'unbekannt'} ${v?.platformVersion || ''}`.trim(), browser: b ? `${b.brand} ${b.version}` : 'Browser unbekannt' }; }
/** Erlaubnis für Geräte im eigenen Netz: granted, prompt, denied oder '' (kennt der Browser nicht) */
export const localState = async () => (await navigator.permissions?.query({ name: 'local-network' }).catch(() => null))?.state || '';
/** Diese Erlaubnis abfragen lassen. Eine Anfrage an eine Adresse im eigenen Netz löst das Fenster des Browsers aus, die Antwort ist gleichgültig. → wurde gefragt */
export async function askLocal(ips) { const ip = ips.find((x) => /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(x)); if (!ip || await localState() !== 'prompt') return false; await Promise.race([fetch(`http://${ip}/`, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', targetAddressSpace: 'local' }).catch(() => {}), new Promise((ok) => setTimeout(ok, 20000))]); return true; }
/** Angaben für die Fehlersuche, wenn die Verbindung scheitert */
export async function report(link) {
  const d = await device(); let sent = 0; let back = 0; let got = 0; const st = new Set(); try { for (const x of (await link.pc.getStats()).values()) if (x.type === 'candidate-pair') { sent += x.requestsSent || 0; back += x.responsesReceived || 0; got += x.requestsReceived || 0; st.add(x.state); } } catch { /* schon geschlossen */ }
  return `Übetool ${VERSION}, ${d.platform}, ${d.browser}. Heimnetz: ${await localState() || 'unbekannt'}. Hier: ${(link.ips || []).join(', ') || 'keine'}. Dort: ${(link.ips2 || []).join(', ') || 'unbekannt'}${link.os ? ` (Android ${link.os})` : ''}. Gesendet ${sent}, beantwortet ${back}, empfangen ${got}. ${link.pc.iceConnectionState} ${[...st].join(' ')}`;
}
/** Verbindung ohne Server: nur Adressen im eigenen Netz. Der Code wird als QR-Code gezeigt und abfotografiert. */
export class Link {
  constructor() { this.pc = new RTCPeerConnection({ iceServers: [] }); this.open = new Promise((ok, no) => { this.ok = ok; this.no = no; }); this.open.catch(() => {}); this.pc.onconnectionstatechange = () => { const s = this.pc.connectionState; if ((s === 'failed' && this.met) || s === 'closed') this.fail(noNet(this.fern)); }; this.box = []; this.wait = []; }
  fail(e) { this.no(e); this.dead = e; this.wait.splice(0).forEach((w) => w.no(e)); }
  use(ch) { this.ch = ch; ch.binaryType = 'arraybuffer'; ch.bufferedAmountLowThreshold = 4 * CH; const up = () => { this.met = true; this.ok(); }; ch.onopen = up; if (ch.readyState === 'open') up(); ch.onclose = () => this.fail(new Error('Die Verbindung wurde getrennt.')); ch.onmessage = (e) => this.take(e.data); }
  async local(kind, zu) { await this.pc.setLocalDescription(); await new Promise((ok) => { if (this.pc.iceGatheringState === 'complete') ok(); this.pc.onicegatheringstatechange = () => { if (this.pc.iceGatheringState === 'complete') ok(); }; setTimeout(ok, 3000); }); const c = packSdp(kind, this.pc.localDescription.sdp, zu); const d = unpackSdp(c); if (!d) throw noNet(false, 'Dieses Gerät ist in keinem WLAN.'); this.ips = d.ips; this.id = d.id; return c; }
  /** Gerät 1: Einladung */
  async invite() { this.use(this.pc.createDataChannel('uebetool')); return this.local('a', { name: (await me()).name, os: (await device()).os }); }
  /** Gerät 2: Einladung lesen, Antwort erzeugen. Bis Gerät 1 die Antwort gelesen hat, darf es dauern: „failed“ zählt erst nach dem ersten Kontakt. */
  async reply(code) { const d = unpackSdp(code); if (d?.type !== 'offer') throw new Error(codeTrouble(code)); this.name = d.name; this.os = d.os; this.ips2 = d.ips; this.pc.ondatachannel = (e) => this.use(e.channel); await this.pc.setRemoteDescription(d); setTimeout(() => { if (!this.met) this.fail(noNet(this.fern, this.fern ? '' : 'Das andere Gerät hat sich nicht gemeldet.')); }, 180000); const c = await this.local('b', d.lang ? { an: d.id, name: (await me()).name, os: (await device()).os } : null); this.fern = sameNet(this.ips, d.ips) === false; return c; }
  /** Gerät 1: Antwort lesen */
  async accept(code) { const bad = codeTrouble(code, this.id); if (bad) throw new Error(bad); const d = unpackSdp(code); this.name = d.name; this.os = d.os; this.ips2 = d.ips; this.fern = sameNet(this.ips, d.ips) === false; await this.pc.setRemoteDescription(d); setTimeout(() => { if (this.ch?.readyState !== 'open') this.fail(noNet(this.fern)); }, 30000); }
  take(x) { if (typeof x === 'string') { this.head = JSON.parse(x); this.parts = []; this.got = 0; } else { this.parts.push(x); this.got += x.byteLength; } if (this.got >= this.head.size) { const m = { ...this.head, blob: new Blob(this.parts, { type: this.head.type || '' }) }; this.parts = []; const w = this.wait.shift(); if (w) w.ok(m); else this.box.push(m); } }
  async send(kind, blob, extra = {}) { this.ch.send(JSON.stringify({ kind, size: blob.size, type: blob.type, ...extra })); for (let i = 0; i < blob.size; i += CH) { if (this.dead) throw this.dead; if (this.ch.bufferedAmount > 16 * CH) await new Promise((ok) => { this.ch.onbufferedamountlow = ok; setTimeout(ok, 5000); }); this.ch.send(await blob.slice(i, i + CH).arrayBuffer()); } }
  next() { if (this.box.length) return Promise.resolve(this.box.shift()); if (this.dead) return Promise.reject(this.dead); return new Promise((ok, no) => this.wait.push({ ok, no })); }
  close() { this.pc.onconnectionstatechange = null; if (this.ch) this.ch.onclose = null; this.pc.close(); }
}
const zip = async (o) => new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('gzip'))).blob(); const unzip = async (b) => new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).json(); const expect = async (l, kind) => { const m = await l.next(); if (m.kind !== kind) throw new Error('Das andere Gerät antwortet unerwartet. Bitte beide aktualisieren und noch einmal versuchen.'); return m; };
/** Beide Geräte führen denselben Ablauf aus: Stand tauschen, fehlende Bilder holen, zusammenführen, gemeinsamen Stand merken */
export async function talk(link, was, say = () => {}) {
  await link.open; const s = await state(was); s.blobIds = blobsOf(s); await link.send('stand', await zip(s)); const t = await unzip((await expect(link, 'stand')).blob); const m = await me(); check(t, m); say(`Verbunden mit ${t.name}. Stände werden verglichen …`);
  const old = (await get('settings', KEY + t.id))?.v; const r = plan({ ...s, was }, t, [old?.stand, t.seen?.[m.id]]); const want = []; for (const id of blobsOf({ pieces: r.put.pieces, profiles: r.put.profiles })) if (!(await get('blobs', id))) want.push(id);
  await link.send('will', await zip(want)); const give = await unzip((await expect(link, 'will')).blob); const mineIds = new Set(s.blobIds); let n = 0; const total = want.length + give.length; const tick = () => { n++; say(`Bilder und Aufnahmen: ${n} von ${total}`); };
  const out = (async () => { for (const id of give) { const b = mineIds.has(id) && await getBlob(id); await link.send('bild', b || new Blob([]), { id, ok: !!b }); tick(); } })(); out.catch(() => {}); for (let i = 0; i < want.length; i++) { const x = await expect(link, 'bild'); if (x.ok && want.includes(x.id)) await putBlob(x.blob, x.id); tick(); } await out;
  const res = await absorb({ ...t, was: r.was }, () => null); const after = await state(r.was); const d = digest(after); await link.send('fertig', await zip({ d, blobIds: blobsOf(after) })); const f = await unzip((await expect(link, 'fertig')).blob); await remember({ id: t.id, name: t.name, blobIds: f.blobIds }, f.d); await link.send('tschuess', new Blob([])); await Promise.race([link.next().catch(() => 0), new Promise((ok) => setTimeout(ok, 3000))]); return res;
}
void PARTS;

/** Nach dem Abgleich wählt das erste Gerät die besseren Fassungen, das zweite wartet. Ältere Versionen trennen gleich: dann false. */
export const tell = async (link, kind, n = 0) => { try { await link.send(kind, new Blob([]), { n }); return true; } catch { return false; } };
export const hear = async (link, ms) => Promise.race([link.next().catch(() => null), new Promise((ok) => { if (ms) setTimeout(() => ok(null), ms); })]);
