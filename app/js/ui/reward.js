// Belohnungen: Feier nach einem Etappenziel, eigene Ziele, Sammlung. Freiwillig und jederzeit ausstellbar.
import { h, fill, icon, toast, dialog, num, confirmBox } from './dom.js'; import { voiceInput, stopDictation } from './voice.js'; import { all, setting, saveSetting } from '../store.js'; import { recentInsts } from '../data.js'; import { uid } from '../core/model.js';
import { dayKey } from '../core/plan.js'; import { SIZES, KINDS, sizeOf, rankOf, streak, progress, settle, pick, fresh } from '../core/reward.js'; import { SAYINGS, JOKES, jokePool } from '../core/humor.js'; import { comic, COMICS, ALT } from './comics.js';

const ID = 'belohnung'; export const rewardState = () => setting(ID, null); const save = (st) => saveSetting(ID, st);
export async function setRewards(on) { const st = await rewardState(); await save(on ? { ...(st?.got ? st : fresh()), on: true, since: st?.on ? st.since : dayKey() } : { ...(st || {}), on: false }); }
async function planData() { const days = {}; const frames = {}; for (const s of await all('settings')) { if (s.id.startsWith('plan:')) days[s.id.slice(5)] = s.v; else if (s.id.startsWith('planSession:')) frames[s.id.slice(12)] = s.v; } return { days, frames, sessions: await all('sessions') }; }

const TITLE = { session: () => 'Übesession geschafft!', stufe: (e) => (e.n > 1 ? `${e.n} neue Tempostufen!` : 'Neue Tempostufe!'), folge: (e) => `${e.n} Übetage in Folge!`, ziel: (e) => 'Ziel erreicht!' };
const WEIGHT = { stufe: 1, session: 2, folge: 3 }; const weight = (e) => (e.kind === 'ziel' ? { klein: 4, mittel: 5, gross: 6 }[e.size] : WEIGHT[e.kind]);
const confetti = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? null : h('div.konfetti', { 'aria-hidden': 'true' }, Array.from({ length: 40 }, (_, i) => h('i', { style: `left:${(i * 37) % 100}%;background:${['#d8392f', '#f2b632', '#1c5fa6', '#17713c', '#75399c'][i % 5]};animation-delay:${(i % 10) * 0.12}s;animation-duration:${2.2 + (i % 5) * 0.35}s` }))));
const jokeText = (id) => JOKES.find((j) => j.id === id)?.t;

/** Nach dem Üben aufrufen. Läuft noch eine Übung, wird erst danach gefeiert. */
export async function celebrate() {
  const old = await rewardState(); if (!old?.on || (await setting('planLauf', null))) return false;
  const { state: st, plus, events } = settle(old, await planData(), dayKey()); if (!plus && !events.length) return false;
  if (!events.length) { await save(st); toast(`+${plus} Punkte. Zusammen ${st.pts}.`); return true; }
  const top = events.sort((a, b) => weight(b) - weight(a))[0]; const big = top.kind === 'ziel' && top.size === 'gross'; const mid = top.kind === 'ziel' && top.size === 'mittel';
  // Kleines abwechselnd mit Bild oder Witz, mittlere Ziele immer mit Bild, große mit goldenem Bild und Witz
  st.turn = (st.turn || 0) + 1; const showPic = big || mid || (top.size !== 'klein' && st.turn % 2 === 1); const showJoke = big || !showPic;
  st.seenPics ||= []; const pic = big ? 'gold' : showPic ? pick(COMICS, st.seenPics) : null; if (pic && !st.pics.includes(pic)) st.pics.push(pic);
  const joke = showJoke ? pick([...new Set(jokePool(await recentInsts(5)))], st.jokes) : null; st.saying ||= []; const say = SAYINGS[pick(SAYINGS.map((_, i) => i), st.saying)];
  const rank = rankOf(st.pts); const up = rank.i > rankOf(old.pts || 0).i; await save(st);
  await dialog(TITLE[top.kind](top), (c) => [big ? confetti() : null, h('div.feier' + (big ? '.gross' : ''),
    top.kind === 'ziel' ? h('p.zielname', h('span.preis', { 'aria-hidden': 'true' }, { klein: '⭐', mittel: '🏅', gross: '🏆' }[top.size]), top.text) : top.text ? h('p.mut', top.text) : null,
    pic ? comic(pic) : null, joke ? h('p.witz', jokeText(joke)) : null, h('p.spruch', say),
    ...events.filter((e) => e.kind === 'ziel' && e.lohn).map((e) => h('div.goenn', h('small', 'Das hast du dir verdient'), h('b', e.lohn))),
    events.length > 1 ? h('p.small', 'Außerdem: ', events.slice(1).map((e) => (e.kind === 'ziel' ? `Ziel „${e.text}“ erreicht` : TITLE[e.kind](e).replace('!', ''))).join(', ')) : null,
    h('div.punkte', h('b', `+${plus} Punkte`), h('span', up ? `Neuer Rang: ${rank.name}` : `zusammen ${st.pts}`))), h('div.act', h('button.pri', { onclick: () => c() }, 'Weiter'))]);
  return true;
}

/** Eigenes Ziel anlegen: Art und Menge, daraus der passende Anreiz; dazu eine selbst gewählte Belohnung */
async function goalDialog(st) {
  const g = { id: uid('z'), kind: 'min', soll: KINDS.min[1], size: 'mittel', text: '', lohn: '', from: dayKey() }; let ok = false;
  await dialog('Eigenes Ziel', (c) => {
    const box = h('div.planform'); const lohn = voiceInput({ label: 'Deine Belohnung', oninput: (v) => { g.lohn = v; } }); const text = voiceInput({ label: 'Dein Ziel', placeholder: 'Zum Beispiel: Romanze auswendig', oninput: (v) => { g.text = v; } }); const info = h('div');
    const chips = (opts, val, on) => h('div.chips.kat2', opts.map(([v, l]) => h('button.tog' + (v === val ? '.on' : ''), { 'aria-pressed': String(v === val), onclick: () => on(v) }, l)));
    const reward = () => { const s = sizeOf(g); fill(info, h('div.anreiz.' + s, h('span.preis', { 'aria-hidden': 'true' }, { klein: '⭐', mittel: '🏅', gross: '🏆' }[s]), h('span', h('b', `${{ klein: 'Kleines', mittel: 'Mittleres', gross: 'Großes' }[s]} Ziel: ${SIZES[s].pts} Punkte`), h('small', SIZES[s].extra)))); lohn.input.placeholder = { klein: 'Zum Beispiel ein Stück Kuchen', mittel: 'Zum Beispiel ein Kinoabend', gross: 'Zum Beispiel ein Konzertbesuch' }[s]; };
    const d = () => { const free = g.kind === 'frei'; fill(box, h('div', h('h3', 'Was willst du schaffen?'), chips(Object.entries(KINDS).map(([k, v]) => [k, v[0]]), g.kind, (v) => { g.kind = v; g.soll = KINDS[v][1]; d(); })),
      free ? h('div', text) : (() => { const n = num({ min: 'Minuten', tage: 'Tage', ueb: 'Übungen' }[g.kind], g.soll, (v) => { g.soll = v; reward(); }, { min: 1, max: 9999 }); n.querySelector('input').addEventListener('input', (e) => { if (+e.target.value > 0) { g.soll = +e.target.value; reward(); } }); return h('div', n); })(),
      free ? h('div', h('h3', 'Wie groß ist das Ziel?'), h('div.chips', Object.entries(SIZES).map(([k, v]) => h('button.tog' + (k === g.size ? '.on' : ''), { 'aria-pressed': String(k === g.size), onclick: () => { g.size = k; d(); } }, v.name)))) : null,
      info, h('div', h('h3', 'Womit belohnst du dich? (freiwillig)'), lohn)); reward(); }; d();
    return [box, h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'), h('button.pri', { onclick: () => { g.text = g.kind === 'frei' ? text.input.value.trim() : `${g.soll} ${KINDS[g.kind][0]}`; g.lohn = lohn.input.value.trim(); if (!g.text) { toast('Schreibe dein Ziel auf.', true); return; } ok = true; c(); } }, 'Ziel setzen'))];
  }); stopDictation(); if (ok) { st.goals.push(g); await save(st); }
}

/** Reiter „Ziele“ im Übeplan */
export async function goalsView(redraw) {
  const st = await rewardState();
  if (!st?.on) return [h('section.katbox.einladung', comic('metronom'), h('div', h('h2', 'Belohnungen beim Üben?'), h('p', 'Sammle Punkte, setze dir eigene Ziele und freue dich nach dem Üben über Sprüche, Karikaturen und Musikerwitze.'), h('p.small.mut', 'Freiwillig, jederzeit ausschaltbar und nie mitten im Spiel. Alles bleibt auf diesem Gerät.'), h('div.row', h('button.pri', { onclick: async () => { await setRewards(true); redraw(); } }, 'Einschalten'), st ? null : h('button', { onclick: async () => { await setRewards(false); location.hash = '#/plan/tag'; } }, 'Nein danke'))))];
  const data = await planData(); const r = rankOf(st.pts); const n = streak([...new Set([...Object.entries(data.days).filter(([, l]) => l.some((x) => x.done)).map(([k]) => k), ...data.sessions.map((s) => dayKey(new Date(s.at)))])], dayKey());
  const reach = async (g) => { g.reach = true; await save(st); await celebrate(); redraw(); }; const drop = async (g) => { if (await confirmBox('Ziel löschen?', g.text, 'Löschen', true)) { st.goals.splice(st.goals.indexOf(g), 1); await save(st); redraw(); } };
  const meter = (p) => h('div.meter', h('i', { style: `width:${Math.min(100, Math.round(p * 100))}%` })); const open = st.goals.filter((g) => !g.done); const done = st.goals.filter((g) => g.done);
  const PRE = { klein: '⭐', mittel: '🏅', gross: '🏆' }; const pics = [...COMICS, 'gold'];
  return [h('div.stand', h('div', h('b.gross', st.pts), h('span', 'Punkte')), h('div', h('b', r.name), r.next ? [meter((st.pts - r.from) / (r.next[0] - r.from)), h('span.small.mut', `noch ${r.next[0] - st.pts} bis „${r.next[1]}“`)] : h('span.small.mut', 'höchster Rang')), h('div', h('b.gross', n), h('span', n === 1 ? 'Übetag' : 'Übetage in Folge'))),
    h('section.katbox', h('h2', h('span.grow', 'Meine Ziele'), h('button.ghost.add', { 'aria-label': 'Eigenes Ziel setzen', onclick: async () => { await goalDialog(st); redraw(); } }, icon('plus'))),
      open.length ? h('ul', open.map((g) => { const p = progress(g, data); return h('li.eintrag.ziel', h('span.preis', { title: SIZES[sizeOf(g)].name }, PRE[sizeOf(g)]), h('span.main', h('b', g.text), g.kind === 'frei' ? null : [meter(p / g.soll), h('span.small.mut', `${p} von ${g.soll}`)], g.lohn ? h('span.small.hinterlegt', `Belohnung: ${g.lohn}`) : null), g.kind === 'frei' ? h('button.los', { onclick: () => reach(g) }, 'Geschafft') : null, h('button.ghost.notenauf', { 'aria-label': `Ziel ${g.text} löschen`, onclick: () => drop(g) }, icon('trash'))); })) : h('p.mut.small', 'Noch kein eigenes Ziel. Je größer das Ziel, desto größer die Belohnung.'),
      done.length ? h('details', h('summary', `Erreicht (${done.length})`), h('ul', done.map((g) => h('li.eintrag', h('span.preis', PRE[sizeOf(g)]), h('span.main', h('b', g.text), h('span.small.mut', [new Date(g.done + 'T12:00').toLocaleDateString('de-DE'), g.lohn].filter(Boolean).join(' · '))))))) : null),
    h('section.katbox', h('h2', h('span.grow', 'Karikaturen'), h('span.small.mut', `${st.pics.length} von ${pics.length}`)), h('div.sammlung', pics.map((k) => (st.pics.includes(k) ? h('button.bild', { 'aria-label': ALT[k], onclick: () => dialog('Karikatur', (c) => [comic(k), h('div.act', h('button.pri', { onclick: () => c() }, 'Schließen'))]) }, comic(k)) : h('span.bild.zu', { title: k === 'gold' ? 'Für ein großes eigenes Ziel' : 'Noch nicht entdeckt' }, k === 'gold' ? '🏆' : '?'))))),
    h('div.row.unten', h('button.ghost', { onclick: async () => { if (await confirmBox('Belohnungen ausschalten?', 'Punkte, Ziele und Karikaturen bleiben gespeichert. Wieder einschalten kannst du unter „Mehr“.', 'Ausschalten')) { await setRewards(false); location.hash = '#/plan/tag'; } } }, 'Belohnungen ausschalten'))];
}
