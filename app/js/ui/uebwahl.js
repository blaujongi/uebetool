// Übungen: Reiter „Tonleitern“ und „Einspielen“. Zeilen zeigen, was eingestellt ist; Antippen ändert es. Start übt alles nacheinander.
import { h, fill, icon, toast, dialog, seg, setFree } from './dom.js'; import { drawScore } from './notation.js'; import { loadPiece, savePiece, newPiece } from '../data.js'; import { startSet } from './mischen.js';
import { KINDS, FORMS, STANDARD, setOf, keyLabel, build, tidy, titleOf, sheetId, renew, rangeOf, wideRange, octaves, defaults, choices, kindsFor } from '../core/uebungen.js'; import { focusFor, program, NEW } from '../core/einspielen.js'; import { canAdapt, ownSettings, ownText, ownSheets, ownPage } from './eigene.js';

const CIRCLE = [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1]; const ART = { bind: 'gebunden', stoss: 'gestoßen', kurz: 'staccato', zwei: '2 gebunden, 2 kurz' }; const HAND = { r: 'rechte Hand', l: 'linke Hand', b: 'beide Hände' }; const MOLL = [['moll', 'natürlich (äolisch)'], ['harm', 'harmonisch'], ['mel', 'melodisch']];
const oktaven = (n) => (n > 1 ? `${n} Oktaven` : '1 Oktave');
export const minuten = (n) => (n === 1 ? '1 Minute' : `${n} Minuten`);
const dauer = (n) => (n < 90 ? minuten(n) : `${Math.floor(n / 60)} Stunden${n % 60 ? ` ${n % 60} Minuten` : ''}`.replace(/^1 Stunden/, '1 Stunde')); const inst = (p) => (p.decay || p.poly ? { ...ART, stoss: 'einzeln' } : ART);
export const chip = (on, t, f, x = {}) => h('button.tog' + (on ? '.on' : ''), { 'aria-pressed': String(!!on), onclick: f, ...x }, t);
/** Zeile mit Beschriftung und Wert. sw: Schalter statt Stift */
export const zeile = (label, value, act, sw = null) => h('button.uezeile', { 'aria-label': `${label}: ${value}`, ...(sw === null ? {} : { role: 'switch', 'aria-checked': String(sw) }), onclick: act }, h('span', h('small', label), h('b', value)), sw === null ? icon('pen') : h('i.schalter' + (sw ? '.an' : '')));
/** Kleine Auswahl: ein Tipp wählt und schließt */
export const pickOne = (title, list, now) => dialog(title, (c) => [h('div.col', list.map(([v, t]) => h('button.wahlzeile' + (v === now ? '.on' : ''), { 'aria-pressed': String(v === now), onclick: () => c(v) }, t))), h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'))]);

/** Übungsblatt holen oder anlegen und so einstellen, dass „Start“ genau das Gewählte tut */
async function prepare(p, R, { kind, o }, s) {
  const x0 = tidy(kind, o, p, R); const id = sheetId(kind, x0, p, R); const old = await loadPiece(id); const x = (old && renew(old, p, R)) || newPiece(build(kind, x0, p, R), { id, ue: { gen: kind, o: x0, cat: KINDS[kind].cat } }); const { from, to, fromAt, toAt, sec, voices, base, pi, ...rest } = x.practice || {}; void from; void to; void fromAt; void toAt; void sec; void voices; void base; void pi;
  const up = s.metro === 'steigernd'; const train = up || s.mic; const { eigen, ...prog } = rest.program || {}; void eigen;
  x.practice = { ...rest, inst: p.id, view: train ? 'trainer' : 'hoeren', mode: s.hear, loop: true, ramp: false, bpm: s.bpm, mikro: !!s.mic, std: 1, ...(s.hear === 'metronom' ? {} : { mit: { mikro: false, ...rest.mit, hoeren: true, selbst: true } }), gleich: train && !up, program: { ...prog, mode: 'speed', start: s.bpm, target: up ? Math.max(s.ziel, s.bpm) : s.bpm, sec: 120 } };
  await savePiece(x); return x;
}
/** Eine Übung startet direkt, mehrere laufen nacheinander mit der Leiste oben */
export async function launch(list, o) {
  setFree(true); if (list.length === 1 && list[0].piece) { sessionStorage.setItem('takte', JSON.stringify({ id: list[0].piece, from: 0, to: 1e9 })); sessionStorage.setItem('los', list[0].piece); location.hash = `#/stueck/${list[0].piece}/ueben`; return; } startSet(list, { back: '#/uebungen', ...o });
}
/** Zuletzt Eingestelltes und Standard je Instrument. Beim Öffnen gilt der Standard, danach bis zum Schließen der App das Geänderte. */
function memory(b, part, p, fresh, keep) {
  const m = ((b[part] ||= {})[p.id] ||= {}); const key = `ue:${part}:${p.id}`; const s = { ...fresh(), ...structuredClone((sessionStorage.getItem(key) ? m.now : m.std || m.now) || {}) }; const pure = (x) => { const { fest, folge, grenz, ...r } = { ...fresh(), ...x }; void fest; void folge; void grenz; return JSON.stringify(Object.entries(r).sort(([a], [c]) => (a < c ? -1 : 1))); }; const same = () => !!m.std && pure(m.std) === pure(s);
  return { s, same, has: () => !!m.std, save: () => { sessionStorage.setItem(key, '1'); m.now = structuredClone(s); return keep(); }, std: async () => { m.std = structuredClone(s); m.now = structuredClone(s); await keep(); toast('Gemerkt. So öffnet sich die Seite ab jetzt.'); }, back: () => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, fresh(), structuredClone(m.std)); } };
}
const stdButton = (m, draw) => (m.same() ? h('button.std', { disabled: true }, icon('check'), 'Standard') : h('button.std', { onclick: async () => { if (!m.has()) { await m.std(); return draw(); } const v = await dialog('Standard', (c) => [h('p', 'Die Einstellungen weichen von deinem Standard ab.'), h('div.act', h('button', { onclick: () => c('back') }, 'Standard laden'), h('button.pri', { onclick: () => c('std') }, 'Als Standard merken'))]); if (v === 'std') await m.std(); if (v === 'back') { m.back(); await m.save(); } draw(); } }, m.has() ? 'Standard …' : 'Als Standard'));

/* ---------- Tonart ---------- */
/** Dur, Moll und Tonarten im Quintenzirkel. one: genau eine Tonart, nur Dur. Oben im Fenster: selbst wählen oder zufällig, dann stellt der Kreis die Grenzen ein */
export async function askKeys(s0, { one: single = false, chrom = false, tr = 0, moll = true } = {}) {
  const s = structuredClone(s0); let rnd = s.order === 'eine'; let one = single && !rnd; const keys = new Set(s.keys); const sorted = () => [...keys].sort((a, b) => a - b);
  const ok = await dialog(chrom ? 'Welcher Anfangston?' : 'Welche Tonart?', (close) => {
    const box = h('div.col.tonwahl'); const done = h('button.pri', { onclick: () => close(true) }, 'Fertig'); const range = (u, d) => { keys.clear(); for (let f = -d; f <= u; f++) keys.add(f); draw(); }; const ends = () => [Math.max(0, ...keys), Math.max(0, ...[...keys].map((f) => -f))];
    const step = (t, i, hi) => { const e = ends(); const set = (v) => { e[i] = v; range(...e); }; return h('div.vz', h('span', t), h('div.step', h('button', { 'aria-label': `${i ? 'b' : 'Kreuz'}-Tonarten weniger`, disabled: e[i] <= 0, onclick: () => set(e[i] - 1) }, '−'), h('b', String(e[i])), h('button', { 'aria-label': `${i ? 'b' : 'Kreuz'}-Tonarten mehr`, disabled: e[i] >= hi, onclick: () => set(e[i] + 1) }, '+'))); };
    const name = (f) => (chrom ? keyLabel(f, 'chrom') : keyLabel(f, 'dur').replace('-Dur', '')); const low = (f) => keyLabel(f, 'moll').replace('-Moll', '');
    const swap = (v) => { if (v === rnd) return; Object.assign(s, flip({ ...s, keys: keys.size ? sorted() : [0] })); rnd = v; one = single && !rnd; keys.clear(); s.keys.forEach((f) => keys.add(f)); draw(); };
    const draw = () => {
      done.disabled = keys.size < (rnd ? 2 : 1); const n = keys.size; const quick = (t, u, d) => chip(n === u + d + 1 && ends()[0] === u && ends()[1] === d, t, () => range(u, d));
      fill(box, seg([[false, 'Selbst wählen'], [true, chrom ? 'Zufälliger Ton' : 'Zufällige Tonart']], rnd, swap), rnd ? h('p.small.mut.grenztext', `Bei jedem Start kommt ${chrom ? 'einer der markierten Töne' : 'eine der markierten Tonarten'} dran.`) : null, single || chrom || !moll ? null : seg([['dur', 'Dur'], ['moll', 'Moll'], ['beide', 'Dur + Moll']], s.dm, (v) => { s.dm = v; draw(); }), single || chrom || !moll || s.dm === 'dur' ? null : h('div.chips', MOLL.map(([k, t]) => chip(s.moll.includes(k), t.replace(' (äolisch)', ''), () => { const l = s.moll.includes(k) ? s.moll.filter((x) => x !== k) : [...s.moll, k]; if (l.length) s.moll = l; draw(); }))),
        one ? null : h('div.vzr', step('♯ bis', 0, 6), step('♭ bis', 1, 5)),
        h('div.zirkel', CIRCLE.map((f, i) => { const minor = !chrom && !single && s.dm === 'moll'; return h('button' + (keys.has(f) ? '.on' : ''), { 'aria-pressed': String(keys.has(f)), 'aria-label': chrom ? name(f) : keyLabel(f, minor ? 'moll' : 'dur'), style: `--x:${Math.sin((i * Math.PI) / 6).toFixed(4)};--y:${(-Math.cos((i * Math.PI) / 6)).toFixed(4)}`, onclick: () => { if (one) { keys.clear(); keys.add(f); } else if (!keys.delete(f)) keys.add(f); draw(); } }, minor ? low(f) : name(f), chrom || single ? null : h('small', minor ? name(f) + '-Dur' : low(f) + '-Moll')); }),
          h('div.mitte', h('b', one ? keyLabel([...keys][0], 'dur') : n === 1 ? (chrom ? '1 Ton' : '1 Tonart') : `${n} ${chrom ? 'Töne' : 'Tonarten'}`), h('span.small.mut', tr ? 'wie notiert' : one ? '' : 'Antippen wählt an und ab'))),
        one ? null : h('div.chips', chrom ? null : [quick('D1', 3, 3), quick('D2', 4, 4)], quick('Alle 12', 6, 5), chip(false, 'Leeren', () => { keys.clear(); draw(); })),
        rnd || one || n < 2 ? null : seg([['folge', 'Der Reihe nach'], ['zufall', 'Gemischt']], s.order, (v) => { s.order = v; }));
    }; draw(); return [box, h('div.act', h('button', { onclick: () => close() }, 'Abbrechen'), done)];
  });
  if (!ok) return null; s.keys = sorted(); return s;
}
/** Grenzen im Quintenzirkel in Worten, z. B. „3 ♯ bis 2 ♭“. null, wenn einzelne Tonarten fehlen */
const bounds = (l) => { const u = Math.max(0, ...l); const d = Math.max(0, ...l.map((f) => -f)); return l.length !== u + d + 1 ? null : l.length === 12 ? 'alle 12' : !d ? `0 bis ${u} ♯` : !u ? `0 bis ${d} ♭` : `${u} ♯ bis ${d} ♭`; };
export const isRandom = (s) => s.order === 'eine' && s.keys.length > 1;
/** Schalter „Zufällige Tonart“: Die feste Auswahl und die Grenzen bleiben jeweils gemerkt */
const flip = (s) => (s.order === 'eine' ? { grenz: s.keys, keys: s.fest || [s.keys.includes(0) ? 0 : s.keys[0]], order: s.folge || 'folge' } : { fest: s.keys, folge: s.order || 'folge', keys: s.grenz || [-2, -1, 0, 1, 2, 3], order: 'eine' });
export const randomSwitch = (s, change) => { const on = s.order === 'eine'; return zeile('Zufällige Tonart', on ? 'an' : 'aus', () => change(flip(s)), on); };
/** Ausgesuchte Tonart je Seite: bleibt bis zum Start stehen, danach kommt eine andere dran */
const pulls = new Map();
export function pull(id, keys, next = false) { const x = pulls.get(id); if (x && !next && !x.used && keys.includes(x.f)) return x.f; const l = keys.length > 1 ? keys.filter((f) => f !== x?.f) : keys; const f = l[Math.floor(Math.random() * l.length)]; pulls.set(id, { f, used: false }); return f; }
export const pulled = (id) => { const x = pulls.get(id); if (x) x.used = true; };
/** Kasten mit der ausgesuchten Tonart */
export const pullBox = (text, { edit, again }) => h('div.zug', h('span', h('small', 'Zufällig ausgesucht'), h('b', { role: 'status', 'aria-label': `Zufällig ausgesucht: ${text}` }, text)), h('button', { onclick: edit }, 'Grenzen'), h('button', { onclick: again }, icon('mix'), 'Andere'));
export const keyText = (s, chrom) => { if (isRandom(s)) { const g = bounds(s.keys); if (g) return g + (chrom ? '' : { dur: ', Dur', moll: ', Moll', beide: ', Dur + Moll' }[s.dm] || ''); } const l = s.keys; const n = (f) => (chrom ? keyLabel(f, 'chrom') : keyLabel(f, s.dm === 'moll' ? 'moll' : 'dur')); if (l.length === 1) return s.dm === 'beide' && !chrom ? `${n(l[0])} und ${keyLabel(l[0], 'moll')}` : n(l[0]); const art = chrom ? '' : { dur: ' Dur', moll: ' Moll', beide: ' Dur + Moll' }[s.dm]; const t = l.length > 6 ? `${l.length} Tonarten` : l.map((f) => n(f).replace(/-(Dur|Moll)/, '')).join(' '); return t + (l.length > 6 ? ',' : '') + (art || ''); };

/* ---------- Metronom ---------- */
const metroText = (s) => (s.metro === 'steigernd' ? `${s.bpm} bis ${s.ziel}, gleichmäßig schneller` : `${s.bpm}, gleiches Tempo`) + (s.hear === 'metronom' ? ', nur Klick' : '');
async function askMetro(s0) {
  const s = structuredClone(s0); const ok = await dialog('Metronom', (c) => { const box = h('div.col'); const st = (label, k) => { const i = h('input', { type: 'text', inputMode: 'numeric', maxLength: 3, value: s[k], 'aria-label': label, onfocus: () => i.select(), onchange: () => { const v = Math.round(+i.value); s[k] = v >= 20 && v <= 240 ? v : s[k]; i.value = s[k]; } }); const go = (d) => { s[k] = Math.max(20, Math.min(240, s[k] + d)); i.value = s[k]; }; return h('div.vz', h('span', label), h('div.step', h('button', { 'aria-label': `${label} langsamer`, onclick: () => go(-4) }, '−'), i, h('button', { 'aria-label': `${label} schneller`, onclick: () => go(4) }, '+'))); };
    const draw = () => fill(box, seg([['gleich', 'Gleiches Tempo'], ['steigernd', 'Schneller werden']], s.metro, (v) => { s.metro = v; if (v === 'steigernd' && s.ziel <= s.bpm) s.ziel = Math.min(240, s.bpm + 20); draw(); }), st(s.metro === 'steigernd' ? 'Start' : 'Tempo', 'bpm'), s.metro === 'steigernd' ? [st('Ziel', 'ziel'), h('p.small.mut', 'Das Tempo steigt gleichmäßig in 2 Minuten bis zum Ziel und bleibt dann dort.')] : null, h('div', h('div.small.mut', 'Du hörst'), seg([['stimme', 'Töne und Klick'], ['metronom', 'Nur Klick']], s.hear, (v) => { s.hear = v; })));
    draw(); return [box, h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'), h('button.pri', { onclick: () => c(true) }, 'Fertig'))]; });
  if (ok && s.metro === 'steigernd' && s.ziel < s.bpm) s.ziel = s.bpm; return ok ? s : null;
}

/* ---------- Übungsformen ---------- */
async function askForms(p, R, s) {
  const on = new Set(s.forms); const one = { ...p, staves: 1, clef: p.clef || p.clefs[0] }; const jobs = [];
  const ok = await dialog('Welche Übungsformen?', (c) => {
    const box = h('div.formen'); const done = h('button.pri', { onclick: () => c(true) }); const paint = () => { for (const e of box.querySelectorAll('.form')) { const x = on.has(e.dataset.k); e.classList.toggle('on', x); e.setAttribute('aria-pressed', String(x)); } done.disabled = !on.size; done.textContent = on.size > 1 ? `Fertig: ${on.size} gewählt` : 'Fertig'; };
    const card = ([k, n, sub, m]) => { const off = s.dm === 'moll' && !m && k !== 'chrom'; const v = h('span.n'); jobs.push(() => { const kind = k === 'chrom' ? 'leiter' : k; drawScore(v, build(kind, { f: 0, mode: k === 'chrom' ? 'chrom' : 'dur', oct: 2, rh: '8', art: 'stoss' }, one, R), { pi: 0, to: 0, width: v.clientWidth, scale: tablet() && v.clientWidth > 290 ? 0.66 : tablet() ? 0.54 : 0.6, head: false }); }); return h('button.form', { 'data-k': k, disabled: off, onclick: () => { if (!on.delete(k)) on.add(k); paint(); } }, h('span.t', h('b', n), h('small', off ? 'nur in Dur' : sub)), v); };
    fill(box, h('div.small.mut', 'Standard'), FORMS.slice(0, 5).map(card), h('div.small.mut', 'Weitere'), FORMS.slice(5).map(card)); paint(); requestAnimationFrame(() => jobs.forEach((j) => { try { j(); } catch (e) { console.warn(e); } })); return [box, h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'), done)];
  }); return ok ? FORMS.map(([k]) => k).filter((k) => on.has(k)) : null;
}
const formText = (s) => { const l = s.forms; const n = (k) => FORMS.find(([x]) => x === k)[1]; if (l.length === 1) return n(l[0]); if (l.length === 5 && STANDARD.every((k) => l.includes(k))) return 'Standard: Tonleitern, Dreiklänge'; return `${l.length} Formen: ${l.map(n).join(', ')}`; };

/** Tablet: Platz für vier Takte in größeren Noten */
export const tablet = () => innerWidth >= 700 && innerHeight >= 700;
const preview = (score) => { const e = h('div.uebild'); const go = () => { if (e.isConnected && e.clientWidth) drawScore(e, score, { pi: 0, width: e.clientWidth, scale: tablet() ? 0.9 : 0.72, head: false, to: Math.min(score.measures.length - 1, tablet() ? 3 : e.clientWidth > 600 ? 1 : 0) }); }; requestAnimationFrame(go); return e; };
export const shuffle = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const shortName = (kind, o) => { const [t] = titleOf(kind, o); const n = kind === 'leiter' && o.mode === 'chrom' ? `Chromatisch ab ${keyLabel(o.f, 'chrom')}` : t.replace('Tonleiter auf jeder Stufe', 'Jede Stufe').replace(/^Tonleiter in /, ''); return n + ({ moll: ' natürlich', harm: ' harmonisch', mel: ' melodisch' }[['roll', 'tri', 'leiter'].includes(kind) ? o.mode : ''] || ''); };

/** Reiter „Tonleitern“ */
export function scales(p, b, keep) {
  const body = h('div.uebwahl'); const R = wideRange(p, b.range[p.id]);
  const mem = memory(b, 'skala', p, () => ({ keys: [defaults('leiter', p).f], dm: 'dur', moll: ['moll', 'harm', 'mel'], order: 'folge', forms: [...STANDARD], oct: 2, art: 'bind', hand: 'r', bpm: 60, ziel: 80, metro: 'gleich', hear: 'stimme', mic: false, min: 2 }), keep); const s = mem.s;
  const change = async (x) => { if (x) { Object.assign(s, x); await mem.save(); draw(); } }; const items = (keys) => setOf(s, keys).map((x) => ({ ...x, o: tidy(x.kind, { ...x.o, hand: s.hand }, p, R) }));
  const zid = `skala:${p.id}`;
  const start = async () => { const keys = isRandom(s) ? [pull(zid, s.keys)] : s.order === 'zufall' ? shuffle(s.keys) : s.keys; const l = []; for (const x of items(keys)) { const q = await prepare(p, R, x, s); l.push({ piece: q.id, name: shortName(x.kind, x.o), min: s.min }); } await mem.save(); pulled(zid); await launch(l, { title: 'Tonleitern', cat: 'technik', inst: p.id }); };
  const draw = () => {
    const chrom = s.forms.every((k) => k === 'chrom'); const f0 = isRandom(s) ? pull(zid, s.keys) : null; const l = items(f0 === null ? s.keys : [f0]); const edit = async () => change(await askKeys(s, { chrom, tr: p.tr })); const max = Math.max(...s.keys.flatMap((f) => octaves(p, R, f, s.dm === 'moll' ? 'moll' : 'dur'))); const oct = Math.min(s.oct, max);
    fill(body, h('div.uezeilen', h('div.paar', zeile(chrom ? 'Anfangston' : 'Tonart', keyText(s, chrom), edit), randomSwitch(s, change)), zeile('Übungsform', formText(s), async () => { const f = await askForms(p, R, s); if (f) change({ forms: f }); }),
      h('div.paar', zeile('Tonumfang', oktaven(oct), async () => { const v = await pickOne('Tonumfang', Array.from({ length: max }, (_, i) => [i + 1, oktaven(i + 1)]), oct); if (v) change({ oct: v }); }), zeile('Artikulation', inst(p)[s.art], async () => { const v = await pickOne('Artikulation', Object.entries(inst(p)), s.art); if (v) change({ art: v }); })),
      p.staves > 1 ? zeile('Hände', HAND[s.hand], async () => { const v = await pickOne('Hände', Object.entries(HAND), s.hand); if (v) change({ hand: v }); }) : null, zeile('Metronom', metroText(s), async () => change(await askMetro(s))),
      h('div' + (l.length > 1 ? '.paar' : ''), zeile('Rückmeldung', s.mic ? 'an' : 'aus', () => change({ mic: !s.mic }), s.mic), l.length > 1 ? zeile('Je Übung', minuten(s.min), async () => { const v = await pickOne('Zeit je Übung', [1, 2, 3, 5].map((n) => [n, minuten(n)]), s.min); if (v) change({ min: v }); }) : null)),
      f0 === null ? null : pullBox(keyText({ ...s, order: 'folge', keys: [f0] }, chrom), { edit, again: () => { pull(zid, s.keys, true); draw(); } }),
      l.length ? preview(build(l[0].kind, l[0].o, p, R)) : h('p.note', 'Diese Übungsformen gibt es nur in Dur. Wähle bei „Tonart“ Dur oder eine andere Übungsform.'), l.length ? h('p.small.mut.summe', l.length > 1 ? `${l.length} Übungen nacheinander, zusammen ${dauer(l.length * s.min)}${l.length * s.min > 45 ? '. Kürzer wird es mit weniger Tonarten oder „Zufällige Tonart“.' : ''}` : 'Eine Übung, läuft bis du stoppst') : null,
      h('div.uestart', stdButton(mem, draw), h('button.pri', { disabled: !l.length, onclick: start }, icon('play'), 'Start')));
  }; draw(); return body;
}

/** Reiter „Einspielen“ */
export function warmup(p, b, keep, pieces = new Map()) {
  const body = h('div.uebwahl'); const span = (k) => (NEW.includes(k) ? wideRange : rangeOf)(p, b.range[p.id]); const F = focusFor(p); const mem = memory(b, 'einspiel', p, () => ({ focus: 'alles', total: 10, items: null, keys: [defaults('leiter', p).f], order: 'folge', bpm: 60, mic: false }), keep); const s = mem.s; const zid = `einspiel:${p.id}`; const cur = () => (isRandom(s) ? pull(zid, s.keys) : s.keys[0]); if (!F.some(([k]) => k === s.focus)) s.focus = 'alles';
  const own = (id) => b.own.find((x) => x.id === id); const list = () => (s.items || program(p, s.focus, s.total)).filter((x) => x.own ? own(x.own) : KINDS[x.kind]); const sum = (l) => l.reduce((a, x) => a + x.min, 0); const optsOf = (x) => tidy(x.kind, { ...x.o, ...(KINDS[x.kind].opts.includes('key') ? { f: cur() } : {}) }, p, span(x.kind));
  const change = async (x) => { if (x) { Object.assign(s, x); await mem.save(); draw(); } };
  const label = (x) => { if (x.own) { const o = own(x.own); const q = pieces.get(o.piece); return [o.name, o.text ? o.text.split('\n')[0] : canAdapt(o, q, p) ? (x.ton === 'prog' ? `Eigene Übung, ${keyLabel(cur(), ownSettings(o, q, p).dm)}` : `Eigene Übung, ${ownText(o, q, p)}`) : 'Eigene Übung']; } const [, sub] = titleOf(x.kind, optsOf(x)); return [KINDS[x.kind].name, (sub || KINDS[x.kind].info)]; };
  const start = async () => { const l = []; for (const x of list()) { if (x.own) { const o = own(x.own); const q = o.piece ? await loadPiece(o.piece) : null; if (o.piece && !q) continue; if (canAdapt(o, q, p)) { l.push(...(await ownSheets(o, q, p, b, { one: true, f: x.ton === 'prog' ? cur() : undefined })).map((y) => ({ ...y, min: x.min }))); continue; } l.push({ name: o.name, min: x.min, ...(q && !q.ue?.bild ? { piece: q.id } : { hash: q ? `#/stueck/${q.id}/original` : `#/uebungen/text/${o.id}` }) }); continue; } const o = optsOf(x); const q = await prepare(p, span(x.kind), { kind: x.kind, o }, { ...s, bpm: x.bpm || KINDS[x.kind].bpm, metro: 'gleich', hear: 'stimme' }); l.push({ piece: q.id, name: shortName(x.kind, o), min: x.min }); } if (!l.length) return toast('Das Programm ist leer. Füge eine Übung hinzu.', true); await mem.save(); pulled(zid); await launch(l, { title: 'Einspielen', cat: 'grund', inst: p.id }); };
  /** Eine Übung des Programms ändern: Zeit, Tempo, Einstellungen, Platz */
  const edit = async (i) => {
    const l = structuredClone(list()); const x = l[i]; const v = await dialog(label(x)[0], (c) => {
      const box = h('div.col.uewahl'); const steps = (t, get, set) => h('div.vz', h('span', t), h('div.step', h('button', { 'aria-label': `${t} weniger`, onclick: () => { set(-1); draw2(); } }, '−'), h('b', get()), h('button', { 'aria-label': `${t} mehr`, onclick: () => { set(1); draw2(); } }, '+')));
      const draw2 = () => { const o = x.own ? null : optsOf(x); fill(box, steps('Minuten', () => x.min, (d) => { x.min = Math.max(1, Math.min(30, x.min + d)); }), x.own ? null : steps('Tempo', () => x.bpm || KINDS[x.kind].bpm, (d) => { x.bpm = Math.max(20, Math.min(240, (x.bpm || KINDS[x.kind].bpm) + 4 * d)); }),
        x.own && canAdapt(own(x.own), pieces.get(own(x.own).piece), p) ? h('div', h('div.small.mut', 'Tonart'), h('div.chips', [['', 'Wie bei der Übung'], ['prog', 'Wie im Programm']].map(([w, n]) => chip((x.ton || '') === w, n, () => { if (w) x.ton = w; else delete x.ton; draw2(); })))) : null,
        x.own ? null : choices(x.kind, o, p, span(x.kind)).filter(([k]) => k !== 'f').map(([k, t, q]) => h('div', h('div.small.mut', t), h('div.chips', q.map(([w, n]) => chip(String(o[k]) === String(w), n, () => { x.o = { ...x.o, [k]: w }; draw2(); }))))),
        h('div.chips', h('button', { disabled: !i, onclick: () => c('up') }, icon('up'), 'Früher'), h('button', { disabled: i === l.length - 1, onclick: () => c('down') }, icon('down'), 'Später'), h('button.danger', { onclick: () => c('weg') }, icon('trash'), 'Entfernen'))); };
      draw2(); return [box, h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'), h('button.pri', { onclick: () => c('ok') }, 'Fertig'))];
    }); if (!v) return; if (v === 'weg') l.splice(i, 1); else if (v !== 'ok') { const j = v === 'up' ? i - 1 : i + 1; [l[i], l[j]] = [l[j], l[i]]; } await change({ items: l });
  };
  const add = async () => {
    const kinds = p.pitched === false ? kindsFor(p) : [...new Set([...kindsFor(p), ...FORMS.map(([k]) => k).filter((k) => k !== 'chrom')])]; const mine = b.own.filter((x) => !x.inst || x.inst === p.id);
    const v = await dialog('Übung hinzufügen', (c) => [h('div.col', mine.length ? h('div.small.mut', 'Eigene') : null, mine.map((x) => h('button.wahlzeile', { onclick: () => c({ own: x.id, min: 2 }) }, x.name)), mine.length ? h('div.small.mut', 'Fertige') : null, kinds.map((k) => h('button.wahlzeile', { onclick: () => c({ kind: k, o: { ...defaults(k, p), f: undefined }, min: 2 }) }, h('span', KINDS[k].name, h('small', KINDS[k].info))))), h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'))]); if (v) await change({ items: [...list(), JSON.parse(JSON.stringify(v))] });
  };
  /** Schwerpunkt oder Dauer neu: Das Programm wird neu zusammengestellt, eigene Änderungen nur nach Rückfrage verworfen */
  const fresh = async (x) => { if (s.items && !await dialog('Programm neu zusammenstellen?', (c) => [h('p', 'Deine Änderungen an diesem Programm gehen dabei verloren.'), h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'), h('button.pri', { onclick: () => c(true) }, 'Neu zusammenstellen'))])) return draw(); change({ ...x, items: null }); };
  const draw = () => {
    const l = list(); const min = sum(l); const edit2 = async () => change(await askKeys(s, { one: true, tr: p.tr }));
    fill(body, F.length > 1 ? h('div', h('div.small.mut', 'Schwerpunkt'), h('div.drei', F.map(([k, t]) => chip(s.focus === k, t, () => fresh({ focus: k }))))) : null, h('div', h('div.small.mut', 'Dauer in Minuten'), h('div.drei.vier', [5, 10, 15, 20].map((n) => chip(s.items ? min === n : s.total === n, n, () => fresh({ total: n }), { 'aria-label': `${n} Minuten` })))),
      p.pitched === false ? null : h('div.paar', zeile('Tonart', keyText(s, false), edit2), randomSwitch(s, change)), isRandom(s) && p.pitched !== false ? pullBox(keyLabel(cur()), { edit: edit2, again: () => { pull(zid, s.keys, true); draw(); } }) : null,
      h('div.paar', zeile('Rückmeldung', s.mic ? 'an' : 'aus', () => change({ mic: !s.mic }), s.mic)),
      h('ul.schritte2', l.map((x, i) => { const [t, sub] = label(x); return h('li', h('button', { 'aria-label': `${t} ändern`, onclick: () => edit(i) }, h('span.m', `${x.min} min`), h('span.t', h('b', t), h('small', sub)), icon('pen'))); }), h('li', h('button.neu', { onclick: add }, icon('plus'), 'Übung hinzufügen'))),
      h('div.uestart', stdButton(mem, draw), h('button.pri', { disabled: !l.length, onclick: start }, icon('play'), `Start, ${minuten(min)}`)));
  }; draw(); return body;
}
/** Eigene Übung groß auf einer Seite: nur Text oder Noten mit Tonart und Oktavlage */
export async function textPage(root, id, b, keep, askRange) { const x = b.own.find((y) => y.id === id); if (x?.piece) return ownPage(root, x, b, keep, askRange); root.append(h('div.page.uebtext', x ? [h('h1', x.name), h('p', x.text)] : h('p.empty', 'Diese Übung gibt es nicht mehr.'), h('a.btn', { href: '#/uebungen' }, 'Zu den Übungen'))); return () => {}; }
