// Klangerzeugung: ein gemeinsamer AudioContext, getrennte Busse, Begrenzer am Ausgang.
import { getBlob } from '../store.js'; import { steady, level as even } from './steady.js';
/** Klangdatei laden; reißt die Verbindung kurz ab, folgen zwei weitere Versuche, sonst bliebe „Start“ ohne Wirkung */
const hole = async (u) => { for (let n = 0; ; n++) { try { const r = await fetch(u); if (!r.ok) throw new Error(`Klang fehlt (${r.status})`); return r; } catch (e) { if (n > 1) throw e; await new Promise((r) => setTimeout(r, 250 * (n + 1))); } } };
export const A = { ctx: null, bus: {}, a4: 443, level: 100 };

/** Um so viel dB klingt der Klick beim Üben seit 0.40.1 lauter; ältere Mikrofontests rechnen damit weiter */
export const CLICK_UP = 5;
/** Töne und Klick haben je einen eigenen Begrenzer: Sonst drückt jeder Schlag den gehaltenen Ton kurz weg, und er pulsiert im Takt */
export function wire(ctx, out) {
  // Fallen Ton- und Klickspitze zusammen, rundet eine weiche Kennlinie nur die Spitze ab: bis 0,85 unverändert, höchstens 1
  const half = ctx.createGain(); half.gain.value = 0.5; const soft = ctx.createWaveShaper(); soft.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = (i / 2048 - 1) * 2; const a = Math.abs(x); return a <= 0.85 ? x : Math.sign(x) * (0.85 + 0.15 * Math.tanh((a - 0.85) / 0.15)); }); half.connect(soft).connect(out);
  const limiter = () => { const l = ctx.createDynamicsCompressor(); l.threshold.value = -7; l.knee.value = 5; l.ratio.value = 16; l.attack.value = 0.002; l.release.value = 0.12; l.connect(half); return l; };
  const tones = limiter(); const beat = limiter(); // Mehr Pegel vor dem Begrenzer. Allpässe verschieben bei Tönen nur die Phasen: Blechbläserspitzen werden flacher, der Klang bleibt, und es passt mehr Lautstärke unter die Grenze
  const amp = (db, to) => { const g = ctx.createGain(); g.gain.value = 10 ** (db / 20); g.connect(to); return g; };
  let turn = tones; for (const f of [600, 300, 150, 150]) { const a = ctx.createBiquadFilter(); a.type = 'allpass'; a.frequency.value = f; a.Q.value = 0.7; a.connect(turn); turn = a; }
  const loudTones = amp(4.5, turn); const loudBeat = amp(CLICK_UP, beat); for (const [b, l] of [['voice', loudTones], ['rhythm', loudBeat], ['click', loudBeat]]) { const g = ctx.createGain(); g.connect(l); A.bus[b] = g; }
  // Das Metronom hat fertig ausgesteuerte Klänge und braucht keinen Begrenzer, der sie leiser macht
  A.bus.metro = ctx.createGain(); A.bus.metro.connect(half); A.bus.metro.gain.value = 1.15;
}
const TOP = 0.96; // höchster Ausschlag am Ausgang: knapp unter der Grenze, ab der es verzerrt
export async function audio() {
  if (!A.ctx) {
    const ctx = new AudioContext({ latencyHint: 'interactive' }); A.ctx = ctx;
    const out = ctx.createGain(); out.gain.value = TOP * (A.level / 100) ** 2; out.connect(ctx.destination); A.out = out; wire(ctx, out);
  }
  if (A.ctx.state !== 'running') await A.ctx.resume(); return A.ctx;
}
const refLevel = () => 0.86 * (A.level / 100) ** 2;
/** Gesamtlautstärke 0 bis 100 */
export const setMaster = (v) => { A.level = v; if (R.out) R.out.gain.setTargetAtTime(refLevel(), R.ctx.currentTime, 0.015); if (A.out) A.out.gain.setTargetAtTime(TOP * (v / 100) ** 2, A.ctx.currentTime, 0.015); };
/** Eigener Regler je Stimme des Mischpults, mündet in den Instrumentenweg. pan: −1 links bis 1 rechts */
export function channel(id, pan = 0) { const k = 'stimme:' + id; if (!A.bus[k]) { const g = A.ctx.createGain(); const p = A.ctx.createStereoPanner(); g.connect(p).connect(A.bus.voice); A.bus[k] = g; g.pan = p; } A.bus[k].pan.pan.value = pan; return k; }
export const setVolume = (bus, v) => { if (A.bus[bus]) A.bus[bus].gain.setTargetAtTime(v * v, A.ctx.currentTime, 0.015); };

/** Sucht im gehaltenen Teil eine nahtlose Schleife und blendet deren Enden ineinander. Arbeitet auf einer Kopie. */
export function makeLoop(x, sr, f) { return findLoop(x, sr, f, 0.35, 0.86) || findLoop(x, sr, f, 0.25, 0.68) || findLoop(x, sr, f, 0.18, 0.5); }
function findLoop(x, sr, f, from, till) {
  const n = x.length; const a = Math.floor(n * from); const per = sr / f; let e = Math.floor(n * till); const fade = Math.min(Math.round(sr * 0.09), Math.floor((e - a) / 4)); if (n < sr * 0.7 || e - a < fade * 3) return null;
  const c = Math.round(sr * 0.02); let best = null; const minLen = Math.floor((e - a) * 0.5);
  for (let s = a + fade; s < e - minLen; s += Math.max(1, Math.round(per * 5))) {
    for (let d = -Math.ceil(per / 2); d <= per / 2; d += Math.max(1, Math.floor(per / 24))) { const p = Math.round(s + d); let num = 0; let x2 = 0; let y2 = 0; for (let i = -c; i < c; i += 3) { const u = x[p + i]; const v = x[e + i]; num += u * v; x2 += u * u; y2 += v * v; } const r = num / Math.sqrt(x2 * y2 + 1e-12) - Math.abs(Math.log((x2 + 1e-9) / (y2 + 1e-9))) * 0.1; if (!best || r > best.r) best = { r, p }; }
  }
  if (!best || best.r < 0.4) return null;
  const y = Float32Array.from(x); for (let i = 0; i < fade; i++) { const w = i / fade; const k = e - fade + i; y[k] = x[k] * Math.cos((w * Math.PI) / 2) ** (best.r > 0.9 ? 2 : 1) + x[best.p - fade + i] * Math.sin((w * Math.PI) / 2) ** (best.r > 0.9 ? 2 : 1); }
  return { data: y, start: best.p / sr, end: e / sr, r: best.r };
}
const sets = new Map();
/** Gehaltene Töne werden gerade: Bläser und eigene Aufnahmen mit gleichmäßigem Ton, Gesang mit gleichmäßiger Lautstärke. Einmal je Aufnahme, erst wenn sie gebraucht wird. */
function hold(n) {
  if (!n.todo) return n; n.todo = false; const sr = n.buf.sampleRate; const x = n.buf.getChannelData(0); const f = 440 * 2 ** ((n.m + n.c / 100 - 69) / 12); const s = n.ls ? { data: even(x, sr, n.ls, n.le, n.on), start: n.ls, end: n.le } : steady(x, sr, f, n.on || 0) || makeLoop(x, sr, f); if (!s) return n;
  n.raw = n.buf; n.buf = A.ctx.createBuffer(1, s.data.length, sr); n.buf.copyToChannel(s.data, 0); n.ls = s.start; n.le = s.end; return n;
}
/** Vor dem Start: Aufnahmen für diese Töne vorbereiten, damit beim Spielen nichts stockt */
export async function prepare(set, list) { let t = performance.now(); for (const [midi, level] of list) { const n = set?.notes.length ? pickSample(set.notes, midi, level) : null; if (!n?.todo) continue; hold(n); if (performance.now() - t > 40) { await new Promise((r) => setTimeout(r)); t = performance.now(); } } }
export const forgetSound = (key) => sets.delete(key);
/** Lädt Einzeltöne: mitgeliefert ('samples') oder eigene Aufnahmen ('eigen') */
export async function loadSound(profile) {
  const src = activeSource(profile); const key = profile.id + ':' + src + ':' + (profile.ownRev || 0) + ':' + (profile.sound || ''); if (sets.has(key)) return sets.get(key);
  let notes = [];
  if (src === 'samples') {
    const dir = `samples/${profile.sound}/`; const idx = await (await hole(dir + 'index.json')).json();
    const pack = idx.pack && (await (await hole(dir + idx.pack)).arrayBuffer()); // Viele kurze Töne stecken zusammen in einer Datei
    notes = await Promise.all(idx.notes.map(async (n) => ({ m: n.m, c: n.c, on: n.on, l: n.l, ls: n.ls, le: n.le, buf: await A.ctx.decodeAudioData(pack ? pack.slice(n.at, n.at + n.n) : await (await hole(dir + n.f)).arrayBuffer()) })));
  } else if (src === 'eigen') {
    for (const s of profile.own || []) { const b = await getBlob(s.blob); if (!b) continue; const pcm = new Float32Array(await b.arrayBuffer()); const buf = A.ctx.createBuffer(1, pcm.length, s.sr); buf.copyToChannel(pcm, 0); notes.push({ m: s.m, c: s.c, on: s.on, buf }); }
  }
  if (!profile.decay && profile.pitched !== false) for (const n of notes) n.todo = true;
  const set = { src, rel: src === 'samples' ? profile.rel : 0, notes: notes.sort((a, b) => a.m - b.m), decay: !!profile.decay, gain: profile.gain || 1, perc: profile.pitched === false }; sets.set(key, set); return set;
}
export function activeSource(p) { if (p.pitched === false) return 'schlag'; if (p.source === 'eigen' && p.own?.length) return 'eigen'; if (p.source === 'synth' || !p.sound) return p.own?.length && p.source !== 'synth' ? 'eigen' : 'synth'; return 'samples'; }
export const SOURCE_NAME = { samples: 'Professionelle Einzeltöne (mitgeliefert)', eigen: 'Eigene Aufnahmen', synth: 'Einfacher synthetischer Klang', schlag: 'Schlagzeug-Einzelschläge (CC0, mitgeliefert)' };

/** Aufnahme mit der nächsten Tonhöhe und passender Lautstärkestufe wählen (0,25 Stufen Unterschied wiegen einen Halbton) */
export function pickSample(notes, midi, level = 0.6) { let best = null; let cost = Infinity; for (const n of notes) { const c = Math.abs(n.m + n.c / 100 - midi) + (n.l === undefined ? 0 : Math.abs(n.l - level) * 4); if (c < cost) { cost = c; best = n; } } return best; }

/** Spielt einen Ton. Rückgabe erlaubt, das Ende bei Tempoänderungen zu verschieben. */
export function playNote(set, midi, t, end, { vel = 1, bus = 'voice', legato = false, level = 0.6 } = {}) {
  const { ctx } = A; const g = ctx.createGain(); g.connect(A.bus[bus]); const tune = 1200 * Math.log2(A.a4 / 440); let node; let lead = 0; const amp = vel * set.gain;
  if (set.notes.length) {
    const s = hold(pickSample(set.notes, midi, level)); node = ctx.createBufferSource(); node.buffer = s.buf; const rate = 2 ** ((midi - s.m - s.c / 100 + tune / 100) / 12); node.playbackRate.value = rate;
    if (s.ls) { node.loop = true; node.loopStart = s.ls; node.loopEnd = s.le; }
    // Einschwingzeit vorziehen, damit der hörbare Einsatz auf dem Schlag liegt
    const off = legato ? Math.min(s.on + 0.04, (s.raw || s.buf).duration / 3) : Math.max(0, s.on - 0.045 * rate); lead = legato ? 0.012 : (s.on - off) / rate; const st = Math.max(ctx.currentTime, t - lead); node.connect(g); node.start(st, off);
    g.gain.setValueAtTime(legato ? 0 : amp, st); if (legato) g.gain.linearRampToValueAtTime(amp, st + 0.03);
  } else {
    node = ctx.createOscillator(); const real = new Float32Array([0, 1, 0.55, 0.32, 0.2, 0.1, 0.05, 0.03]); node.setPeriodicWave(ctx.createPeriodicWave(real, new Float32Array(8))); node.frequency.value = A.a4 * 2 ** ((midi - 69) / 12); node.connect(g); const st = Math.max(ctx.currentTime, t); node.start(st); g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(amp * 0.2, st + 0.02);
  }
  const rel = set.rel || (set.decay ? 0.12 : 0.05); const lv = set.notes.length ? amp : amp * 0.2;
  const v = { end: 0, setEnd(e) { v.end = e; const c = ctx.currentTime; g.gain.cancelScheduledValues(Math.max(c, e - rel, t + 0.031)); g.gain.setValueAtTime(lv, Math.max(c, e - rel * 0.6, t + 0.031)); g.gain.linearRampToValueAtTime(0, Math.max(c + 0.01, e + rel * 0.4, t + 0.05)); node.stop(Math.max(c + 0.02, e + rel, t + 0.1)); }, stop() { const c = ctx.currentTime; try { g.gain.cancelScheduledValues(c); g.gain.setTargetAtTime(0, c, 0.012); node.stop(c + 0.08); } catch { /* schon beendet */ } } };
  v.setEnd(end); return v;
}
/** Obertonspektrum eines Einzeltons aus der Mitte der Aufnahme (Anteile der ersten Teiltöne) */
export function harmonics(x, sr, f, max = 40, mid = null) {
  const n = Math.min(x.length, Math.round(sr * 0.5)); const a = Math.max(0, Math.min(x.length - n, Math.round((mid === null ? x.length * 0.4 : mid * sr) - n / 2))); const K = Math.min(max, Math.floor(Math.min(sr * 0.45, 9000) / f)); const amp = new Float32Array(K + 1);
  const mag = (w) => { let re = 0; let im = 0; const c = 2 * Math.cos(w); let s1 = 0; let s2 = 0; for (let i = 0; i < n; i++) { const s = x[a + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))) + c * s1 - s2; s2 = s1; s1 = s; } re = s1 - s2 * Math.cos(w); im = s2 * Math.sin(w); return Math.hypot(re, im); };
  for (let k = 1; k <= K; k++) { let best = 0; for (const d of [-0.004, -0.002, 0, 0.002, 0.004]) best = Math.max(best, mag((2 * Math.PI * f * k * (1 + d)) / sr)); amp[k] = best; }
  const e = Math.sqrt(amp.reduce((s, v) => s + v * v, 0)) || 1; return amp.map((v) => v / e);
}
/**
 * Referenzton: gerader Dauerton mit der Klangfarbe des Instruments. Keine Aufnahme und keine Schleife, sondern eine feste Schwingung;
 * eigener Weg ohne Begrenzer und mit großem Puffer, damit auch ein ausgelastetes Handy ihn ohne Aussetzer spielt.
 * parts: Verhältnisse zum Grundton (Bordun mit Quinte oder Dreiklang, rein gestimmt), level: Lautstärke. Es klingt immer höchstens einer: Zwei fast gleiche Töne würden miteinander schweben, also pulsieren.
 */
const R = { ctx: null, out: null, now: null };
export function steadyTone(set, midi, parts = [1], level = 1) {
  R.now?.stop(); if (!R.ctx) { R.ctx = new AudioContext({ latencyHint: 'playback' }); R.out = R.ctx.createGain(); R.out.gain.value = refLevel(); R.out.connect(R.ctx.destination); } const { ctx } = R; clearTimeout(R.sleep); if (ctx.state !== 'running') ctx.resume();
  const s = set.notes.length ? pickSample(set.notes, midi, 0.6) : null; const f = A.a4 * 2 ** ((midi - 69) / 12); let amp = Float32Array.from([0, 1, 0.55, 0.32, 0.2, 0.1, 0.05, 0.03]);
  if (s) { s.harm ||= harmonics((s.raw || s.buf).getChannelData(0), s.buf.sampleRate, 440 * 2 ** ((s.m + s.c / 100 - 69) / 12), 40, set.decay ? (s.on || 0) + 0.35 : null); amp = s.harm; } const e = Math.sqrt(amp.reduce((a, v) => a + v * v, 0));
  // Verschiedene Phasen halten die Spitzen niedrig; so klingt der Ton voll, ohne zu übersteuern
  const re = new Float32Array(amp.length); const im = new Float32Array(amp.length); for (let k = 1; k < amp.length; k++) { const ph = (Math.PI * k * (k - 1)) / amp.length; re[k] = (amp[k] / e) * Math.sin(ph); im[k] = (amp[k] / e) * Math.cos(ph); }
  const wave = ctx.createPeriodicWave(re, im, { disableNormalization: true }); const oscs = parts.map((r) => { const osc = ctx.createOscillator(); osc.setPeriodicWave(wave); osc.frequency.value = f * r; return osc; }); const g = ctx.createGain(); const t = ctx.currentTime + 0.02; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((0.29 * level) / parts.length ** 0.7, t + 0.08); g.connect(R.out); for (const x of oscs) { x.connect(g); x.start(t); }
  const v = { stop() { if (R.now !== v) return; R.now = null; const c = ctx.currentTime; g.gain.cancelScheduledValues(c); g.gain.setTargetAtTime(0, c, 0.03); for (const x of oscs) x.stop(c + 0.25); R.sleep = setTimeout(() => { if (!R.now) ctx.suspend(); }, 1500); } }; R.now = v; return v;
}
const hits = new Map();
/** Aufgenommene Schlaginstrumente für das Metronom, je betont (1) und einfach (0); gebaut mit tools/build-klicks.py */
const KLICKS = ['klaves', 'glocke', 'triangel', 'trommel', 'becken', 'bongo', 'klatschen', 'schellen', 'rassel'];
/** Beim Üben: so viele dB leiser, damit sie dem Holzblock entsprechen (gemessen, tests/e2e/klicks.mjs) */
const QUIET = { klaves: 3.9, glocke: 9.4, triangel: 6.3, trommel: 6.9, becken: 8.5, bongo: 6.4, klatschen: 5.9, schellen: 7.6, rassel: 5.6 };
/** kind: holz | signal | weich | schlag | ein Klang aus KLICKS; strong: betonter Schlag */
let loading = null; export const loadHits = () => (loading ||= readHits().catch((e) => { loading = null; throw e; }));
async function readHits() {
  const { ctx } = A; const get = async (f) => ctx.decodeAudioData(await (await hole('samples/schlag/' + f + '.mp3')).arrayBuffer());
  const [h, r, s] = await Promise.all([get('holz'), get('holz2'), get('snare')]); hits.set('holz', h); hits.set('rhythm', r); hits.set('snare', s);
  await Promise.all(KLICKS.flatMap((k) => ['1', '0'].map(async (s) => { try { hits.set('metro-' + k + s, await ctx.decodeAudioData(await (await hole(`samples/schlag/${k}${s}.wav`)).arrayBuffer())); } catch { /* fehlt der Klang, schlägt der Holzblock */ } })));
  const mk = (len, fn) => { const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fn(i / ctx.sampleRate) * Math.min(1, (d.length - i) / 60); return b; };
  for (const [k, f] of [['signal1', 1568], ['signal0', 1046]]) hits.set(k, mk(0.07, (t) => 0.55 * Math.sin(2 * Math.PI * f * t) * Math.min(1, t / 0.002) * Math.exp(-t * 45)));
  for (const [k, f] of [['weich1', 880], ['weich0', 620]]) hits.set(k, mk(0.09, (t) => 0.75 * Math.sin(2 * Math.PI * f * t) * Math.min(1, t / 0.006) * Math.exp(-t * 55)));
  // Metronomklänge: Obertöne im Bereich, den kleine Lautsprecher gut abstrahlen, sanft gesättigt und bis an die Grenze ausgesteuert
  const loud = (key, len, drive, fn) => { const b = mk(len, (t) => Math.tanh(drive * fn(t))); const d = b.getChannelData(0); let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] /= pk; hits.set(key, b); };
  const tone = (f, mix, up, down) => (t) => mix.reduce((a, m, i) => a + m * Math.sin(2 * Math.PI * f * (i + 1) * t), 0) * Math.min(1, t / up) * Math.exp(-t * down);
  for (const [k, f] of [['1', 1568], ['0', 1046]]) loud('metro-signal' + k, 0.13, 2.6, tone(f, [1, 0.5, 0.3], 0.0015, 24));
  for (const [k, f] of [['1', 880], ['0', 620]]) loud('metro-weich' + k, 0.13, 1.5, tone(f, [1, 0.45, 0.25], 0.005, 28));
  const wood = h.getChannelData(0); let top = 0; for (const v of wood) top = Math.max(top, Math.abs(v)); const at = wood.findIndex((v) => Math.abs(v) > top * 0.1);
  for (const [k, r] of [['1', 1.22], ['0', 1]]) { const body = tone(1150 * r, [0.55, 0.45], 0.001, 38); loud('metro-holz' + k, 0.12, 2.4, (t) => (wood[at + Math.round(t * r * h.sampleRate)] || 0) / top + body(t)); }
}
/** Klick des Metronoms. lv: 3 betont, 2 Schlag, 1 Unterteilung */
export function click(kind, t, lv) { const { ctx } = A; const n = ctx.createBufferSource(); const g = ctx.createGain(); n.buffer = hits.get(`metro-${kind}${lv === 3 ? 1 : 0}`) || hits.get('metro-holz0'); g.gain.value = lv === 3 ? 1 : KLICKS.includes(kind) ? (lv === 2 ? 1 : 0.42) : lv === 2 ? 0.8 : 0.36; /* Aufnahmen unterscheiden die 1 durch die Tonhöhe */ n.connect(g).connect(A.bus.metro); n.start(Math.max(ctx.currentTime, t)); return { end: t + 0.3, setEnd() {}, stop() { try { n.stop(); } catch { /* beendet */ } } }; }
export function hit(kind, t, { strong = false, bus = 'click', vel = 1 } = {}) {
  const { ctx } = A; const n = ctx.createBufferSource(); const g = ctx.createGain(); if (KLICKS.includes(kind) && !hits.has('metro-' + kind + 0)) kind = 'holz'; const rec = KLICKS.includes(kind); if (rec) vel *= 10 ** (-(QUIET[kind] + (strong ? 1.5 : 0)) / 20); /* so laut wie der Holzblock beim Üben */ n.buffer = rec ? hits.get('metro-' + kind + (strong ? 1 : 0)) : kind === 'signal' || kind === 'weich' ? hits.get(kind + (strong ? 1 : 0)) : hits.get(kind); if (kind === 'holz') n.playbackRate.value = strong ? 1.22 : 1;
  g.gain.value = vel * (strong ? 1 : 0.6); n.connect(g).connect(A.bus[bus]); n.start(Math.max(ctx.currentTime, t)); return { end: t + 0.3, setEnd() {}, stop() { try { n.stop(); } catch { /* beendet */ } } };
}
export const outLatency = () => (A.ctx ? A.ctx.outputLatency || A.ctx.baseLatency || 0 : 0);
