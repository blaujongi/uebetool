import test from 'node:test'; import assert from 'node:assert/strict'; import { festigenSequence, festigenStart, festigenSlowEnd, Progress, festigenCheck } from '../../app/js/practice/modes.js';
import { grade, expected, defaultRules, passResult, RunningGrade, PRESETS } from '../../app/js/practice/grade.js'; import { buildTimeline } from '../../app/js/core/timeline.js'; import { parse } from '../fixtures/pieces.mjs'; import { PPQ } from '../../app/js/core/model.js';
test('Festigen: beide verbindlichen Folgen', () => {
  assert.equal(festigenStart(72), 55); assert.deepEqual(festigenSequence(72), [55, 70, 60, 75, 65, 80, 70, 85, 75, 90]);
  assert.deepEqual(festigenSequence(72, 50), [50, 65, 55, 70, 60, 75, 65, 80, 70, 85, 75, 90]); assert.equal(festigenSlowEnd(80), 85); assert.equal(festigenSlowEnd(72), 75);
});
test('Festigen: andere Sprünge treffen die langsame Endstufe', () => {
  for (const t of [60, 72, 80, 97, 133]) for (const u of [10, 15, 20, 30, 45]) for (const d of [5, 10, 15, 25]) { if (u <= d) { assert.ok(festigenCheck(50, u, d)); continue; } const s = festigenSequence(t, festigenStart(t), u, d); assert.equal(s.at(-2), festigenSlowEnd(t)); assert.equal(s.at(-1), festigenSlowEnd(t) + u); assert.ok(s.every((x) => x % 5 === 0)); s.forEach((x, i) => { if (i) assert.ok(i % 2 ? x > s[i - 1] : x < s[i - 1], `${t} ${u} ${d}: ${s}`); }); }
});
test('Standard: 3 Erfolge → +5; Fehler setzt zurück; unsicher ändert nichts; Stufe zurück', () => {
  const p = new Progress({ mode: 'standard', start: 60, target: 70 }); p.pass('erfolg'); p.pass('erfolg'); p.pass('unsicher'); assert.equal(p.streak, 2); assert.equal(p.pass('erfolg'), true); assert.equal(p.bpm, 65); assert.equal(p.streak, 0);
  p.pass('erfolg'); p.pass('fehler'); assert.equal(p.streak, 0); p.back(); assert.equal(p.bpm, 60); for (let i = 0; i < 9; i++) p.pass('erfolg'); assert.equal(p.bpm, 70); assert.ok(p.atEnd);
});
test('Festigen: Ablauf bis zum gehaltenen Zieltempo', () => { const p = new Progress({ mode: 'festigen', target: 72, start: 55 }); const seen = [p.bpm]; for (let i = 0; i < 60; i++) if (p.pass('erfolg')) seen.push(p.bpm); assert.deepEqual(seen, [55, 70, 60, 75, 65, 80, 70, 85, 75, 90]); assert.equal(p.bpm, 90); });
const tl = buildTimeline(parse("C4:4 D4:4 'E4:4 r:4 | F4:2 (G4:4 A4:4)")); const T = (x) => x / PPQ * 0.75; const E = expected(tl, T); const r = defaultRules('normal');
const play = (mod = () => ({})) => E.map((e, i) => ({ on: e.on, off: e.on + e.len * (e.art === 'staccato' ? 0.5 : 0.93), midi: e.midi, spread: 5, c: 0.95, n: 20, ...mod(e, i) })).filter((x) => !x.drop);
const st = (ev, now, rr = r) => grade(E, ev, rr, now);
test('Bewertung: richtig, Gründe, Auslassung, Zusatz, unsicher', () => {
  assert.ok(st(play()).notes.every((n) => n.state === 'ok'));
  const why = (f, i = 1, rr) => { const n = st(play((e, k) => (k === i ? f(e) : {})), Infinity, rr).notes[i]; return n.state + ':' + n.why.join(','); };
  assert.equal(why((e) => ({ on: e.on + 0.15, off: e.end })), 'bad:zu spät'); assert.equal(why((e) => ({ on: e.on - 0.15 })), 'bad:zu früh'); assert.equal(why((e) => ({ midi: e.midi + 0.45 })), 'bad:zu hoch'); assert.match(why((e) => ({ midi: e.midi + 1 })), /falscher Ton/); assert.equal(why((e) => ({ off: e.on + 0.2 })), 'bad:zu kurz'); assert.equal(why(() => ({ drop: true })), 'bad:ausgelassen'); assert.equal(why(() => ({ c: 0.5, n: 1 })), 'unsure:'); assert.equal(why((e) => ({ off: e.on + e.len * 1.6 }), 2), 'bad:zu lang');
  const x = st([...play(), { on: E[2].on + 0.55, off: E[2].on + 0.65, midi: 70, spread: 3, c: 0.95, n: 8 }].sort((a, b) => a.on - b.on)); assert.equal(x.extra.length, 1);
});
test('Live: Note bleibt offen, bis alle Kriterien beurteilt sind; Fehler sofort', () => {
  const ev = play(); const n0 = { ...ev[0], off: null }; const at = (t, e) => grade(E, e, r, t).notes[0]; assert.equal(at(E[0].on + 0.3, [n0]).state, null); assert.equal(at(E[0].on + 0.3, [{ ...n0, midi: n0.midi + 2 }]).state, 'bad'); assert.equal(at(E[0].end + 0.02, ev.slice(0, 1)).state, 'ok');
});
test('Durchlauf: Quote, Anzahl, zu wenig sichere Daten', () => { const r = { ...defaultRules('normal'), passQuote: 90, minSure: 70 };
  const mk = (ok, bad, unsure, extra = 0) => ({ notes: [...Array(ok).fill({ state: 'ok' }), ...Array(bad).fill({ state: 'bad' }), ...Array(unsure).fill({ state: 'unsure' })], extra: Array(extra).fill({}) });
  assert.equal(passResult(mk(9, 1, 0), r).result, 'erfolg'); assert.equal(passResult(mk(8, 2, 0), r).result, 'fehler'); assert.equal(passResult(mk(6, 0, 4), r).result, 'unsicher'); assert.equal(passResult(mk(9, 1, 0, 1), r).result, 'fehler'); assert.equal(passResult(mk(8, 2, 0), { ...r, passMode: 'count', passCount: 8 }).result, 'erfolg');
  assert.ok(PRESETS.streng.onset < PRESETS.normal.onset);
});
test('Messrahmen bleiben auch bei sehr hohen Tönen gültig', async () => { const { FrameStream } = await import('../../app/js/audio/pitch.js'); for (const sr of [44100, 48000]) for (const fmin of [25, 200, 330, 900]) { const f = new FrameStream(sr, { fmin, fmax: 4200 }); for (let i = 0; i < 20; i++) for (const o of f.push(Float32Array.from({ length: 960 }, (_, k) => Math.sin((i * 960 + k) * 0.1)), (i * 960) / sr)) assert.ok(Number.isFinite(o.db), `${sr} ${fmin}`); } });

test('Langer Durchlauf (104 s): frühe Noten bleiben grün, obwohl nur die letzten 30 s an Ereignissen vorliegen', () => {
  const N = 416; const ex = Array.from({ length: N }, (_, i) => ({ i, multi: false, on: 4 + i * 0.25, end: 4.25 + i * 0.25, len: 0.25, midis: [41 + (i % 7)], midi: 41 + (i % 7), ids: ['n' + i], mi: i >> 4, bar: i >> 4, art: 'plain', beat: 1, nextOn: 4.25 + i * 0.25, rest: false }));
  const all = ex.filter((e) => e.i !== 50 && e.i !== 300).map((e) => ({ on: e.on + 0.03, off: e.on + 0.24, midi: e.midi + (e.i === 100 ? 2 : 0), spread: 5, c: 0.95, n: 12 })); const G = new RunningGrade(); let res; const cfg = { pitched: true, dur: true };
  for (let t = 4; t < 112; t += 0.5) res = G.update(ex, all.filter((v) => v.on < t && (v.off > t - 30)), r, t, cfg);
  res = G.update(ex, all.filter((v) => v.off > 82), r, Infinity, cfg); assert.equal(res.notes.length, N); const bad = res.notes.map((n, i) => (n.state !== 'ok' ? i : -1)).filter((i) => i >= 0); assert.deepEqual(bad, [50, 100, 300]); assert.ok(res.notes[50].miss); assert.equal(res.extra.length, 0); assert.equal(passResult(res, r).result, 'erfolg');
  const S = new RunningGrade(); for (let t = 4; t < 112; t += 0.5) res = S.update(ex, all.filter((v) => v.on > 60 && v.on < t && v.off > t - 30), r, t, cfg); assert.ok(res.notes.slice(0, 220).every((n) => n.miss)); assert.ok(res.notes.slice(230, 299).every((n) => n.state === 'ok'));
});
test('Pegelschwelle folgt leisen Mikrofonen', async () => { const { AutoGate } = await import('../../app/js/audio/pitch.js'); const g = new AutoGate(-56); let t = 0; for (; t < 2; t += 0.005) g.push({ t, db: -78 }); assert.equal(g.gate, -68); for (; t < 60; t += 0.005) g.push({ t, db: -50 }); assert.ok(g.gate < -44 + 0.1 && g.gate < -40); });
