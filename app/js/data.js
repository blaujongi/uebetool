// Stücke, Profile und Einstellungen; Export und Import als Datei
import { all, get, put, del, getBlob, putBlob, setting, saveSetting } from './store.js'; import { PROFILES } from './practice/profiles.js'; import { defaultRules, PRESETS, stufe } from './practice/grade.js'; import { uid, newScore, SCHEMA, tidySlurs } from './core/model.js'; import { VERSION } from './version.js'; import { pieceName, baseName } from './core/naming.js';
import { isDraftSetting } from './draft.js';
export const newPiece = (score, extra = {}) => ({ id: uid('st'), title: pieceName(score), folder: null, score, pages: [], ink: { score: [], pages: {} }, sections: [], recs: [], created: Date.now(), updated: Date.now(), ...extra });
export const savePiece = (p) => { p.updated = Date.now(); p.title = titleOf(p); return put('pieces', p); };
/** Erzeugtes Übungsblatt: steht unter „Übungen“, nicht bei den Stücken */
export const isSheet = (p) => !!p.ue?.gen; const titleOf = (p) => (p.ue ? baseName(p.score) : pieceName(p.score));
/** Ergänzt fehlende Felder älterer Speicherstände, ohne Vorhandenes zu ändern */
export function upgradePiece(p) { p.ink ||= { score: [], pages: {} }; p.ink.score ||= []; p.ink.pages ||= {}; p.sections ||= []; p.recs ||= []; p.pages ||= []; p.score.schema ||= SCHEMA; if (!p.boegen) { if (p.pages.length) tidySlurs(p.score); p.boegen = 1; } return p; }
/** Einmal je Start: ältere Stücke auf die einheitliche Bezeichnung bringen. Nur der Anzeigename ändert sich. */
/** Zuletzt benutzte Instrumente der eigenen Stücke, neueste zuerst */
export async function recentInsts(n = 3) { const l = (await all('pieces')).sort((a, b) => (b.updated || 0) - (a.updated || 0)); return [...new Set(l.flatMap((p) => p.score.parts.map((q) => q.inst)).filter(Boolean))].slice(0, n); }
/** Eigene Instrumente aus Stücken, Übeplan und Übungen als [Kennung, Name] */
export async function myInsts() {
  const ids = new Set(await recentInsts(8)); for (const s of await all('settings')) if (s.id.startsWith('plan:')) for (const x of s.v) if (x.inst) ids.add(x.inst); for (const s of await all('sessions')) if (s.inst) ids.add(s.inst);
  return (await profiles()).filter((p) => ids.has(p.id)).map((p) => [p.id, p.name]);
}
export async function renamePieces() { for (const p of await all('pieces')) { const t = titleOf(p); if (t !== p.title) { p.title = t; await put('pieces', p); } } }
export const loadPiece = async (id) => { const p = await get('pieces', id); return p && upgradePiece(p); };
export async function copyPiece(p, title) { const c = structuredClone(p); c.id = uid('st'); c.score.id = uid('s'); c.score.title = title || (p.score.title || 'Ohne Titel') + ' (Kopie)'; c.title = pieceName(c.score); c.created = c.updated = Date.now(); c.copyOf = p.title; const map = {}; for (const b of blobIds(p)) { const x = await getBlob(b); if (x) map[b] = await putBlob(x); } remap(c, map); await put('pieces', c); return c; }
export const blobIds = (p) => [...p.pages, ...p.recs.map((r) => r.blob)].filter(Boolean);
const remap = (p, m) => { p.pages = p.pages.map((b) => m[b] || b); p.recs.forEach((r) => { if (r.blob) r.blob = m[r.blob] || r.blob; }); };
/** Bilder, die auch ein anderes Stück benutzt, bleiben */
export async function deletePiece(p) { const used = new Set((await all('pieces')).filter((q) => q.id !== p.id).flatMap(blobIds)); for (const b of blobIds(p)) if (!used.has(b)) await del('blobs', b); await del('pieces', p.id); for (const g of await all('programs')) if (g.items.includes(p.id)) { g.items = g.items.filter((x) => x !== p.id); await put('programs', g); } }
/** Seit 0.3.0 gehört die nötige Trefferquote zur Voreinstellung (vorher fest 90 %). Selbst geänderte Werte bleiben. */
function upgradeRules(r, own) { if (own && !own.v && PRESETS[r.preset] && own.passQuote === 90) r.passQuote = PRESETS[r.preset].passQuote; if (own && !own.v && own.minSure === 70) r.minSure = 60; if (own && !(own.v >= 4) && own.preset === 'grosszuegig') Object.assign(r, stufe('grosszuegig')); /* „Leicht“ ist seit 0.72.0 nachsichtiger */ r.v = 4; return r; }
/** Profile: Vorgaben aus profiles.js, überlagert von gespeicherten Änderungen */
export async function profiles() { const own = await all('profiles'); const m = new Map(Object.entries(PROFILES).map(([id, p]) => [id, { id, builtin: true, rules: defaultRules(), ...structuredClone(p) }])); for (const o of own) m.set(o.id, { ...(m.get(o.id) || PROFILES[o.base] && { ...structuredClone(PROFILES[o.base]) } || {}), ...o, rules: upgradeRules({ ...defaultRules(o.rules ? 'normal' : undefined), ...o.rules }, o.rules) }); return [...m.values()]; }
export const profile = async (id) => (await profiles()).find((p) => p.id === id);
export async function saveProfile(id, patch) { const cur = (await get('profiles', id)) || { id }; Object.assign(cur, patch); await put('profiles', cur); return profile(id); }
export async function guessProfile(score, pi = 0) { const last = await setting('lastProfile'); const n = (score.parts[pi].name || '').toLowerCase(); const m = [['tuba', /tuba|bass in/], ['klarinette', /klarin|clarin/], ['horn', /waldhorn|^horn|horn in|corno|french/], ['oboe', /oboe/], ['klavier', /piano|klavier/], ['schlagzeug', /schlag|drum|snare|perc/], ['floete', /fl[öo]te|flute/], ['trompete', /trompet|trumpet/], ['posaune', /posaun|trombone/], ['fagott', /fagott|bassoon/]].find(([, re]) => re.test(n)); return score.parts[pi].inst || m?.[0] || last || (score.parts[pi].staves > 1 ? 'klavier' : null); }

const z = () => import('../vendor/fflate.js'); const enc = new TextEncoder();
async function bundle(pieces, extra = {}) {
  const { zipSync } = await z(); const files = {}; const types = {}; const add = async (id) => { const b = id && !types[id] && await getBlob(id); if (b) { types[id] = b.type; files['blobs/' + id] = [new Uint8Array(await b.arrayBuffer()), { level: 0 }]; } };
  for (const p of pieces) for (const b of blobIds(p)) await add(b); for (const p of extra.profiles || []) for (const o of p.own || []) await add(o.blob); for (const s of extra.settings || []) if (s.id === 'aufnahmen') for (const r of s.v) await add(r.blob);
  files['uebetool.json'] = enc.encode(JSON.stringify({ format: 1, version: VERSION, at: new Date().toISOString(), pieces, types, ...extra })); return new Blob([zipSync(files)], { type: 'application/zip' });
}
export const exportPiece = (p) => bundle([p]);
export const exportAll = async () => bundle(await all('pieces'), { profiles: await all('profiles'), settings: (await all('settings')).filter((s) => !isDraftSetting(s) && s.id !== 'geraet' && !s.id.startsWith('abgleich:')), folders: await all('folders'), programs: await all('programs'), sessions: await all('sessions') });
/** Import ergänzt; vorhandene Stücke werden nie überschrieben, sondern kommen als weitere Kopie dazu. */
export async function importBundle(file) {
  const { unzipSync, strFromU8 } = await z(); const f = unzipSync(new Uint8Array(await file.arrayBuffer())); if (!f['uebetool.json']) throw new Error('Das ist keine Übetool-Datei.'); const d = JSON.parse(strFromU8(f['uebetool.json'])); if (d.format > 1) throw new Error('Diese Datei stammt aus einer neueren Version. Bitte zuerst das Übetool aktualisieren.');
  if (d.abgleich) { const x = await (await import('./abgleich.js')).takeFile(d, f); (await import('./ui/abgleich.js')).showFile(x); return x.count.neu; }
  const map = {}; const blob = async (id) => { if (!id || map[id]) return; const x = f['blobs/' + id]; if (x) map[id] = await putBlob(new Blob([x], { type: d.types[id] || '' })); }; const ids = {}; const have = new Set((await all('pieces')).map((p) => p.id));
  for (const p of d.pieces) { if (isSheet(p) && have.has(p.id)) continue; upgradePiece(p); for (const b of blobIds(p)) await blob(b); remap(p, map); const old = p.id; if (have.has(p.id)) { p.id = uid('st'); p.score.title = (p.score.title || 'Ohne Titel') + ' (importiert)'; } p.title = titleOf(p); ids[old] = p.id; await put('pieces', p); }
  for (const x of d.folders || []) if (!(await get('folders', x.id))) await put('folders', x); for (const g of d.programs || []) if (!(await get('programs', g.id))) { g.items = g.items.map((i) => ids[i] || i); await put('programs', g); }
  for (const p of d.profiles || []) { for (const o of p.own || []) { await blob(o.blob); o.blob = map[o.blob] || o.blob; } if (!(await get('profiles', p.id))) await put('profiles', p); } for (const s of d.settings || []) { const cur = await get('settings', s.id); if (s.id === 'aufnahmen') { const old = cur?.v || []; const more = s.v.filter((r) => !old.some((x) => x.id === r.id)); for (const r of more) { await blob(r.blob); r.blob = map[r.blob] || r.blob; } await put('settings', { id: s.id, v: [...old, ...more].sort((a, b) => a.at - b.at) }); continue; } if (cur && s.id.startsWith('zeit:')) { cur.v.l = [...cur.v.l, ...s.v.l.filter((x) => !cur.v.l.some((y) => y.id === x.id))]; await put('settings', cur); continue; } if (s.id === 'uebungen') for (const x of s.v.own || []) if (x.piece) x.piece = ids[x.piece] || x.piece; if (!cur) await put('settings', s); else if (s.id === 'uebungen') { const own = cur.v.own || []; cur.v.own = [...own, ...(s.v.own || []).filter((x) => !own.some((y) => y.id === x.id))]; await put('settings', cur); } } for (const s of d.sessions || []) await put('sessions', s); return d.pieces.length;
}
export async function demoPiece() { const { importMusicXml } = await import('./core/musicxml.js'); const s = importMusicXml(await (await fetch('beispiel.musicxml')).text()); return newPiece(s); } void newScore; void saveSetting;
