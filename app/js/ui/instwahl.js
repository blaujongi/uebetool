// Mein Instrument: einmal wählen, gilt für Übungen, Stimmgerät und Aufgaben
import { h, dialog, check } from './dom.js'; import { setting, saveSetting } from '../store.js'; import { profiles, myInsts } from '../data.js'; import { rewardState, setRewards } from './reward.js';
/** Gewähltes Instrument, sonst das zuletzt benutzte der eigenen Stücke, sonst null */
export async function myInst() { const ps = await profiles(); const id = await setting('meinInst', null) || (await myInsts())[0]?.[0]; return ps.find((p) => p.id === id) || null; }
export async function setInst(id) { for (const k of ['meinInst', 'uebInst', 'stimmInst', 'planInstrument', 'lastProfile']) await saveSetting(k, id); }
const short = (n) => n.replace(/ \((?!ohne).*\)$/, '').replace(' (ohne Tonhöhe)', '');
/** Auswahl als große Felder; own: schon benutzte zuerst */
export async function instButtons(on, now = '') { const mine = new Set((await myInsts()).map(([id]) => id)); const ps = (await profiles()).sort((a, b) => mine.has(b.id) - mine.has(a.id)); return h('div.instwahl', ps.map((p) => h('button.tog' + (p.id === now ? '.on' : ''), { 'aria-pressed': String(p.id === now), onclick: () => on(p.id) }, short(p.name)))); }
export async function askInst() { const b = await myInst(); let c; const box = await instButtons((id) => c(id), b?.id); const id = await dialog('Mein Instrument', (close) => { c = close; return [box, h('div.act', h('button', { onclick: () => close() }, 'Abbrechen'))]; }); if (id) await setInst(id); return id; }
/** Erste Frage beim allerersten Start */
export async function firstQuestion(done) { const fresh = (await rewardState()) === null; let fun = true; return h('section.card.erste', h('h2', 'Welches Instrument spielst du?'), await instButtons(async (id) => { await setInst(id); if (fresh) await setRewards(fun); done(); }), fresh ? check('Punkte und lustige Bilder nach dem Üben', true, (v) => { fun = v; }) : null); }
export const shortName = short;
