import test from 'node:test'; import assert from 'node:assert/strict';
import { build, kindsFor, keysOf, rangeOf, ticksOk, titleOf, tidy, choices, octaves, sheetId, partials, KINDS, FORMS, STANDARD, setOf, renew } from '../../app/js/core/uebungen.js'; import { PROFILES, } from '../../app/js/practice/profiles.js'; import { writtenMidi, checkMeasures, pitchName } from '../../app/js/core/model.js'; import { buildTimeline } from '../../app/js/core/timeline.js';
const P = (id) => ({ id, ...PROFILES[id] }); const names = (s, n = 99) => s.parts[0].m.flatMap((m) => m.v[0].ev).filter((e) => e.k === 'n').slice(0, n).map((e) => pitchName(e.p[0])).join(' ');
test('jede Übung, jedes Instrument, jede Einstellung: volle Takte, im Umfang, spielbar', () => {
  let n = 0; for (const id of Object.keys(PROFILES)) { const p = P(id); const R = rangeOf(p); const full = [p.range[0] - p.tr, p.range[1] - p.tr];
    for (const k of [...kindsFor(p), ...(p.pitched === false ? [] : FORMS.map(([x]) => x).filter((x) => x !== 'chrom' && !kindsFor(p).includes(x)))]) { const combos = []; const base = tidy(k, {}, p, R); combos.push(base); for (const [f] of keysOf('dur')) for (const mode of ['dur', 'moll', 'harm', 'mel', 'chrom', 'dom']) for (const oct of [1, 2, 3, 'ganz']) combos.push({ ...base, f, mode, oct, rh: ['4', '8', 't', '16'][(n + f + 7) % 4], art: ['bind', 'stoss', 'kurz', 'zwei'][n % 4], hand: ['r', 'l', 'b'][n++ % 3] });
      for (const c of combos) { const s = build(k, c, p, R); const t = `${id} ${k} ${JSON.stringify(c)}`; assert.ok(ticksOk(s), 'Taktlänge ' + t); assert.equal(checkMeasures(s).length, 0, t); if (p.pitched !== false) for (const m of s.parts[0].m) for (const v of m.v) for (const e of v.ev) for (const q of e.p) { const w = writtenMidi(q); assert.ok(w >= full[0] && w <= full[1], `${t}: ${pitchName(q)}`); assert.ok(Math.abs(q.a) <= 2, t); } let open = 0; for (const v of [0, 1]) for (const m of s.parts[0].m) for (const e of m.v[v]?.ev || []) { open += (e.sl || 0) - (e.se || 0); assert.ok(open >= 0 && open < 2, 'Bogen ' + t); } assert.equal(open, 0, 'Bogen offen ' + t); } }
  } assert.ok(n > 5000);
});
test('Töne stimmen', () => {
  const k = P('klarinette'); const R = rangeOf(k); assert.equal(names(build('leiter', { f: 1, mode: 'dur', oct: 1 }, k, R)), 'g a h c′ d′ e′ fis′ g′ fis′ e′ d′ c′ h a g');
  const h = names(build('leiter', { f: 0, mode: 'harm', oct: 1 }, P('oboe'))); assert.match(h, /^a′ h′ c″ d″ e″ f″ gis″ a″ gis″/); const m = names(build('leiter', { f: 0, mode: 'mel', oct: 1 }, P('oboe'))); assert.match(m, /fis″ gis″ a″ g″ f″/);
  assert.match(names(build('drei', { f: 0, mode: 'dom', oct: 1, rh: '4' }, P('oboe'))), /^c. e. g. b. c/); assert.match(names(build('terzen', { f: 0, oct: 1 }, P('oboe'))), /^c. e. d. f./);
  const n = build('natur', { teil: '3-4' }, P('horn')); assert.equal(names(n, 5), 'g c′ g c′ g'); assert.deepEqual(n.parts[0].m.filter((_, i) => i % 2 === 0).map((x) => x.v[0].ev[0].text), ['leer', '2', '1', '1+2', '2+3', '1+3', '1+2+3']); assert.ok(partials(P('trompete'), rangeOf(P('trompete'))).includes('3-4'));
  const r = names(build('register', { f: 0 }, k)); assert.match(r, /^e h′ e f c″ f g d″ g/);
});
test('Namen, Auswahl, Kennung', () => {
  const o = P('oboe'); const R = rangeOf(o); assert.deepEqual(titleOf('leiter', tidy('leiter', { f: -3, mode: 'harm', oct: 1, rh: '16', art: 'zwei' }, o, R)), ['Tonleiter c-Moll', 'harmonisch, 1 Oktave, Sechzehntel, zwei gebunden, zwei gestoßen']); assert.deepEqual(titleOf('natur', { teil: '3-4' }), ['Naturtöne binden', '3. und 4. Naturton']);
  for (const id of Object.keys(PROFILES)) for (const k of kindsFor(P(id))) { const p = P(id); const x = tidy(k, {}, p, rangeOf(p)); for (const [key, , l] of choices(k, x, p, rangeOf(p))) assert.ok(l.some(([v]) => String(v) === String(x[key])), `${id} ${k} ${key} ${x[key]}`); assert.ok(titleOf(k, x)[0].startsWith(KINDS[k].name)); }
  assert.ok(octaves(P('klavier'), rangeOf(P('klavier')), 0, 'dur').length >= 2); assert.equal(sheetId('leiter', { f: 1 }, o, R), sheetId('leiter', { f: 1, teil: '4-5' }, o, R)); assert.notEqual(sheetId('leiter', { f: 1 }, o, R), sheetId('leiter', { f: 2 }, o, R));
  const tl = buildTimeline(build('leiter', { f: 0 }, o), { pi: 0, from: 0, to: 1 }); assert.ok(tl.notes.length > 8);
});
test('Tonleiterformen nach Michaels Vorgabe', () => {
  const o = P('oboe'); const c = (k, x = {}) => names(build(k, { f: 0, oct: 1, rh: '8', ...x }, o)).replace(/[′″‴]/g, '');
  const t = P('klavier'); const roll = build('roll', { f: 0, oct: 2 }, t); const bars = roll.parts[0].m.map((m) => m.v[0].ev); const nm = (b) => b.map((e) => pitchName(e.p[0]).replace(/[′″‴]/g, '')).join('');
  assert.equal(bars.length, 16); assert.ok(bars.slice(0, 15).every((b) => b.length === 15 && b[0].dur.b === 8 && b.slice(1).every((e) => e.dur.b === 16))); assert.equal(nm(bars[0]), 'cdefgahchagfedc'); assert.equal(nm(bars[1]), 'defgahcdchagfed'); assert.deepEqual(bars[1].map((e) => e.dur.b), [8, ...Array(14).fill(16)]);
  assert.equal(nm(bars[7]), 'cdefgahchagfedc'); assert.equal(writtenMidi(bars[7][7].p[0]), writtenMidi(bars[0][0].p[0]) + 24); assert.equal(nm(bars[8]), 'hcdefgahagfedch'); assert.equal(nm(bars[9]), 'ahcdefgagfedcha'); assert.equal(nm(bars[14]), 'cdefgahchagfedc');
  assert.match(c('tri'), /^c d e d e f e f g f g a g a h a h c c h a h a g/); assert.equal(c('drei3'), 'c e g e g c c g e g e c c'); assert.match(names(build('drei4', { f: 0, oct: 2 }, t)).replace(/[′″‴]/g, ''), /^c e g c e g c e g c e g c e g c c g e c/);
  assert.match(c('terzen'), /^c e d f e g/); assert.match(c('quarten'), /^c f d g e a/); assert.match(c('quinten'), /^c g d a e h/); assert.match(c('sept'), /^c e g b c/); assert.match(names(build('verm', { f: 0, oct: 1 }, t)).replace(/[′″‴]/g, ''), /^h d f as h/);
});
test('Auswahl als Folge', () => {
  const x = { keys: [0, 1], dm: 'beide', moll: ['moll', 'harm', 'mel'], forms: STANDARD, oct: 2, art: 'bind' }; const l = setOf(x); assert.equal(l.length, 2 * (5 + 6 + 3)); assert.deepEqual(l.slice(5, 8).map((y) => [y.kind, y.o.mode, y.o.f]), [['roll', 'moll', 0], ['roll', 'harm', 0], ['roll', 'mel', 0]]);
  assert.equal(setOf({ ...x, dm: 'moll', forms: ['terzen'] }).length, 0); assert.equal(setOf({ ...x, dm: 'beide', forms: ['chrom'] }).length, 2);
});
test('Blätter aus 0.37.0 bekommen die neuen Noten, Anmerkungen am Anfang behalten ihren Takt', () => {
  const t = P('klavier'); const R = rangeOf(t); const o = tidy('roll', { oct: 2 }, t, R); const x = { ue: { gen: 'roll', o }, score: build('roll', o, t, R), practice: { bpm: 70 } }; const S = { b: 16, d: 0 }; const ev = x.score.parts[0].m[6].v[0].ev; ev[0].dur = S; ev.push(structuredClone(ev[1])); assert.equal(ev.length, 16); const ids = x.score.measures.map((m) => m.id);
  renew(x, t, R); assert.ok(x.score.parts[0].m.every((m) => m.v[0].ev.length !== 16)); assert.deepEqual(x.score.measures.slice(0, 6).map((m) => m.id), ids.slice(0, 6)); assert.equal(x.practice.bpm, 70); const again = x.score; renew(x, t, R); assert.equal(x.score, again);
});
