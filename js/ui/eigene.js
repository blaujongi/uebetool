// Eigene Übung mit Noten: andere Tonarten und passende Oktavlage. Es entstehen eigene Blätter, das Original bleibt, wie es ist.
import { h, fill, icon, head, toast } from './dom.js'; import { drawScore } from './notation.js'; import { loadPiece, savePiece, newPiece, profiles, myInsts } from '../data.js'; import { all, setting } from '../store.js'; import { midiName } from '../core/model.js'; import { baseName } from '../core/naming.js'; import { keyLabel, wideRange } from '../core/uebungen.js';
import { planFor, adapt, keyOf, circleKey, isOriginal, sourceMark, fitting } from '../core/anpassen.js'; import { zeile, pickOne, askKeys, keyText, launch, minuten, chip, shuffle, tablet, isRandom, randomSwitch, pull, pulled, pullBox } from './uebwahl.js';

const LAGE = { auto: 'passend zum Tonumfang', nah: 'nah am Original', hoch: 'eine Oktave höher', tief: 'eine Oktave tiefer' }; const okt = (n) => `${Math.abs(n) === 1 ? 'eine Oktave' : `${Math.abs(n)} Oktaven`} ${n > 0 ? 'höher' : 'tiefer'}`;
const span = (p, b) => wideRange(p, b.range[p.id]); const label = (f, mode) => keyLabel(f, mode); const list = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} und ${l[l.length - 1]}`);
/** Lässt sich dieser Eintrag transponieren? Nur mit erkannten Noten und nicht am Schlagzeug */
export const canAdapt = (x, piece, p) => !!(x.piece && piece && !piece.ue?.bild && p.pitched !== false);
/** Einstellungen dieses Eintrags am Instrument: Tonarten, Reihenfolge, Oktavlage, Stimme, Minuten. Vorgabe: wie im Original */
export function ownSettings(x, piece, p) {
  const v = x.an?.[p.id] || {}; const n = piece.score.parts.length; const mine = piece.score.parts.findIndex((q) => q.inst === p.id); const pi = v.pi < n ? v.pi : Math.max(0, mine); const k = keyOf(piece.score, p, pi);
  return { order: 'folge', lage: 'auto', min: 2, keys: [circleKey(k.f)], ...v, pi, dm: k.mode, home: k.f };
}
const target = (s, f) => (f === circleKey(s.home) ? s.home : f); const planOf = (piece, p, b, s, f) => planFor(piece.score, p, span(p, b), { f: target(s, f), lage: s.lage, pi: s.pi });
export const ownText = (x, piece, p) => { const s = ownSettings(x, piece, p); return keyText(s, false); };

/** Blatt in Tonart f holen oder anlegen. Ohne Änderung ist es das Original selbst. Tempo und Ansicht wie zuletzt bei dieser Übung */
async function version(x, piece, p, b, s, f) {
  const plan = planOf(piece, p, b, s, f); if (isOriginal(piece.score, p, plan, s.pi)) return piece;
  const id = ['ue', p.id, 'eigen', piece.id, s.pi, f, s.lage].join('_').replace(/[^\w-]/g, '-'); const mark = JSON.stringify([sourceMark(piece.score, p, s.pi), plan.semis, plan.shifts]); const old = await loadPiece(id); let q = old;
  if (!q || q.ue.mark !== mark) { const score = adapt(piece.score, p, plan, { pi: s.pi }); score.none = { ...score.none, subtitle: true, composer: true }; score.subtitle = ''; if (q) { score.id = q.score.id; q.score = score; } else q = newPiece(score, { id }); }
  q.score.title = `${x.name} ${label(f, s.dm)}`; q.ue = { gen: 'eigen', own: x.id, from: piece.id, mark, cat: x.group === 'klang' ? 'grund' : 'technik' };
  const last = (await all('pieces')).filter((y) => y.practice && (y.id === piece.id || y.ue?.from === piece.id)).sort((a, c) => c.updated - a.updated)[0]?.practice;
  if (last) { const { from, to, fromAt, toAt, sec, base, pi, voices, ...rest } = last; void from; void to; void fromAt; void toAt; void sec; void base; void pi; void voices; q.practice = { ...rest, inst: p.id }; } else if (!q.practice) { const t = q.score.measures.find((m) => m.tempo)?.tempo?.bpm || 60; q.practice = { view: 'hoeren', inst: p.id, bpm: t }; }
  await savePiece(q); return q;
}
const zug = (x, p) => `eigen:${x.id}:${p.id}`;
/** Blätter für den Ablauf. one: nur eine Tonart je Durchgang, der Reihe nach oder per Zufall. f: feste Tonart, z. B. die des Einspielprogramms */
export async function ownSheets(x, piece, p, b, { one = false, f } = {}) {
  const s = ownSettings(x, piece, p); let keys = f !== undefined ? [f] : isRandom(s) ? [pull(zug(x, p), s.keys)] : s.order === 'zufall' ? shuffle(s.keys) : s.keys;
  if (one && keys.length > 1) { if (s.order === 'folge') { const i = (x.an[p.id].next || 0) % keys.length; x.an[p.id].next = i + 1; keys = [keys[i]]; } else keys = keys.slice(0, 1); }
  if (f === undefined) pulled(zug(x, p));
  const out = []; for (const k of keys) { const q = await version(x, piece, p, b, s, k); out.push({ piece: q.id, name: q === piece ? x.name : `${x.name} ${label(k, s.dm)}`, min: s.min }); } return out;
}
export async function startOwn(x, piece, p, b, keep) { const l = await ownSheets(x, piece, p, b); await keep(); await launch(l, { title: x.name, cat: x.group === 'klang' ? 'grund' : 'technik', inst: p.id }); }

/** Seite einer eigenen Übung: Zeilen zum Antippen, Notenbild, Start */
export async function ownPage(root, x, b, keep, askRange) {
  const [piece, ps, mine] = [await loadPiece(x.piece), await profiles(), await myInsts()]; const id = x.inst || (await setting('uebInst', null)) || (await setting('lastProfile', null)) || mine[0]?.[0]; const p = ps.find((q) => q.id === id) || ps[0]; const body = h('div.uebwahl'); let shown = null; let pass = 0;
  const draw = () => {
    const s = ownSettings(x, piece, p); const rnd = isRandom(s); if (rnd) shown = pull(zug(x, p), s.keys); else if (!s.keys.includes(shown)) shown = s.keys[0]; const R = span(p, b); const plans = new Map(s.keys.map((f) => [f, planOf(piece, p, b, s, f)])); const bad = s.keys.filter((f) => plans.get(f).art === 'nicht'); const pl = plans.get(shown); const nm = (f) => label(f, s.dm);
    const change = async (v) => { if (!v) return; const { dm, home, ...rest } = { ...s, ...v }; void dm; void home; x.an = { ...x.an, [p.id]: rest }; await keep(); draw(); };
    const near = planFor(piece.score, p, R, { f: target(s, shown), lage: 'nah', pi: s.pi }).semis; const o = (pl.semis - near) / 12; const M = piece.score.measures; const where = (m) => (m.from === m.to ? `Takt ${M[m.from].n}` : `Takt ${M[m.from].n} bis ${M[m.to].n}`); const own = `${midiName(R[0])} bis ${midiName(R[1])}`; const range = h('button', { onclick: async () => { if (await askRange(p, b, R, keep)) draw(); } }, 'Tonumfang ändern');
    const note = () => {
      if (bad.length) { const ok = s.keys.filter((f) => !bad.includes(f)); const fit = ok.length ? [] : fitting(piece.score, p, R, { lage: s.lage, pi: s.pi }).slice(0, 3); const w = plans.get(bad[0]); const why = `${s.keys.length > 1 ? `In ${list(bad.map(nm))}` : 'Die Übung'} passt ${s.keys.length > 1 ? 'die Übung ' : ''}nicht ganz in deinen Tonumfang (${own}). ${bad.length === 1 && w.lo !== null ? `Sie reicht von ${midiName(w.lo)} bis ${midiName(w.hi)}. ` : ''}${ok.length || fit.length ? '' : s.lage === 'auto' ? 'Auch in anderen Tonarten passt sie nicht.' : ''}`;
        return h('div.note.passt', { role: 'status' }, h('p', why.trim()), h('div.chips', s.lage !== 'auto' ? h('button', { onclick: () => change({ lage: 'auto' }) }, 'Passende Oktavlage') : null, ok.length ? h('button', { onclick: () => change({ keys: ok }) }, 'Nur passende Tonarten') : null, fit.map((f) => h('button', { onclick: () => change({ keys: [f] }) }, `Nach ${nm(f)}`)), range)); }
      if (pl.art === 'phrasen') return h('div.note.passt', { role: 'status' }, h('p', `${s.keys.length > 1 ? `In ${nm(shown)}: ` : ''}Damit alles in deinen Tonumfang passt, ${pl.moved.length > 1 ? 'liegen ganze Phrasen' : 'liegt eine ganze Phrase'} anders: ${list(pl.moved.map((m) => `${where(m)} ${okt(m.okt)}`))}.`), h('div.chips', h('button', { onclick: () => change({ lage: 'nah' }) }, 'Lieber wie im Original'), range));
      return h('p.small.mut.summe', { role: 'status' }, `Passt in deinen Tonumfang (${own})${o && s.lage === 'auto' ? `, dafür ${okt(o)}` : ''}.`);
    };
    const view = h('div.uebild.ganz'); const my = ++pass; const paint = () => { if (my !== pass || !view.isConnected || !view.clientWidth) return; const score = adapt(piece.score, p, pl, { pi: s.pi }); drawScore(view, score, { pi: 0, width: view.clientWidth, scale: tablet() ? 0.9 : 0.72, head: false }); }; requestAnimationFrame(paint);
    const edit = async () => { const v = await askKeys(s, { moll: false, tr: p.tr }); if (v) { shown = null; const { keys, order, fest, folge, grenz } = v; change({ keys, order, fest, folge, grenz }); } };
    fill(body, h('div.uezeilen', h('div.paar', zeile('Tonart', keyText(s, false), edit), randomSwitch(s, change)), zeile('Oktavlage', LAGE[s.lage], async () => { const v = await pickOne('Oktavlage', Object.entries(LAGE).map(([k, t]) => [k, t[0].toUpperCase() + t.slice(1)]), s.lage); if (v) change({ lage: v }); }),
      piece.score.parts.length > 1 ? zeile('Stimme', piece.score.parts[s.pi].name, async () => { const v = await pickOne('Stimme', piece.score.parts.map((q, i) => [i, q.name]), s.pi); if (v !== undefined) { shown = null; const { keys, ...rest } = x.an?.[p.id] || {}; void keys; x.an = { ...x.an, [p.id]: { ...rest, pi: v } }; await keep(); draw(); } }) : null,
      s.keys.length > 1 && !rnd ? zeile('Je Tonart', minuten(s.min), async () => { const v = await pickOne('Zeit je Tonart', [1, 2, 3, 5].map((n) => [n, minuten(n)]), s.min); if (v) change({ min: v }); }) : null),
      rnd ? pullBox(nm(shown), { edit, again: () => { pull(zug(x, p), s.keys, true); draw(); } }) : null, note(), s.keys.length > 1 && !rnd ? h('div.chips.tonzeile', { role: 'group', 'aria-label': 'Noten zeigen in' }, s.keys.map((f) => chip(f === shown, nm(f), () => { shown = f; draw(); }))) : null, view,
      h('p.small.mut.summe', s.keys.length > 1 && !rnd ? `${s.keys.length} Tonarten nacheinander, zusammen ${minuten(s.keys.length * s.min)}. Dein Original bleibt unverändert.` : 'Dein Original bleibt unverändert.'),
      h('div.uestart', h('a.btn.std', { href: `#/stueck/${piece.id}/noten` }, 'Original'), h('button.pri', { onclick: () => startOwn(x, piece, p, b, keep).catch((e) => toast(e.message, true)) }, icon('play'), 'Start')));
  };
  root.append(h('div.page.uebpage', head(x.name, 'list'), h('div.row.sp.uekopf2', h('a.btn.ghost', { href: '#/uebungen' }, icon('back'), 'Alle Übungen'), h('span.small.mut', p.name)), piece ? body : h('p.empty', 'Die Noten zu dieser Übung sind nicht mehr auf dem Gerät.'))); if (piece) draw(); return () => { pass++; };
}
