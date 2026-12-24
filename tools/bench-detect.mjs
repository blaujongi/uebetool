// Misst die Erkennung mit echten Instrumentenaufnahmen (Einzeltöne), zu Tonfolgen zusammengesetzt.
// node tools/bench-detect.mjs [instrument …]
import { execFileSync } from 'node:child_process'; import { readFileSync } from 'node:fs'; import { AutoGate, FrameStream, NoteTracker, measure, median, tidy } from '../app/js/audio/pitch.js';
import { makeLoop, pickSample } from '../app/js/audio/engine.js'; import { PROFILES } from '../app/js/practice/profiles.js'; import { grade, expected, defaultRules, PRESETS } from '../app/js/practice/grade.js'; import { buildTimeline } from '../app/js/core/timeline.js'; import { parse } from '../tests/fixtures/pieces.mjs'; import { PPQ, midiName } from '../app/js/core/model.js';
const SR = 48000; const cache = new Map();
/** Dekodiert einen Einzelton (einzelne Datei oder Abschnitt einer Sammeldatei) und verlängert Blasinstrumente wie die App durch eine Schleife */
export function sample(inst, idx, n) {
  const k = inst + ':' + (n.f ?? n.at); if (!cache.has(k)) {
    const dir = `app/samples/${inst}/`; const input = idx.pack ? readFileSync(dir + idx.pack).subarray(n.at, n.at + n.n) : readFileSync(dir + n.f); const b = execFileSync('ffmpeg', ['-v', 'error', '-i', '-', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { input, maxBuffer: 1 << 28 }); const x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    const l = inst === 'klavier' ? null : makeLoop(x, SR, 440 * 2 ** ((n.m + n.c / 100 - 69) / 12)); cache.set(k, l ? { x: l.data, a: Math.round(l.start * SR), e: Math.round(l.end * SR) } : { x });
  } return cache.get(k);
}
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
/** notes: [{on, len, midi, vel?, legato?}] → Audiopuffer mit realen Tönen */
export function perform(inst, notes, { noise = -62, dur = Math.max(...notes.map((n) => n.on + n.len)) + 0.8, soft = false, highpass = 0, quiet = 0 } = {}) {
  const idx = JSON.parse(readFileSync(`app/samples/${inst}/index.json`)); const out = new Float32Array(Math.ceil(dur * SR));
  for (const n of notes) {
    const s = pickSample(idx.notes, n.midi, 0.6); const { x, a: la, e: le } = sample(inst, idx, s); const rate = 2 ** ((n.midi - s.m - s.c / 100) / 12); const lead = n.legato ? s.on + 0.08 : 0; const t0 = n.on - (n.legato ? 0.012 : s.on / rate); const N = Math.round((n.len + (n.legato ? 0.012 : s.on / rate)) * SR); const rel = Math.round(0.035 * SR); const att = n.legato ? 0.025 * SR : soft ? 0.06 * SR : 1;
    for (let i = 0; i < N + rel; i++) { let p = i * rate + lead * SR; if (le && p >= le) p = la + ((p - la) % (le - la)); const k = Math.floor(p); if (k + 1 >= x.length) break; const o = Math.round(t0 * SR) + i; if (o < 0 || o >= out.length) continue; const g = Math.min(1, i / att) * (i > N ? 1 - (i - N) / rel : 1) * (n.vel ?? 1); out[o] += (x[k] + (x[k + 1] - x[k]) * (p - k)) * g; }
  }
  const g = 10 ** (noise / 20); for (let i = 0; i < out.length; i++) out[i] += rnd() * g * 1.7;
  if (highpass) { const a = Math.exp((-2 * Math.PI * highpass) / SR); let px = 0; let py = 0; for (let i = 0; i < out.length; i++) { const y = a * (py + out[i] - px); px = out[i]; py = y; out[i] = y; } }
  if (quiet) { const q = 10 ** (-quiet / 20); for (let i = 0; i < out.length; i++) out[i] *= q; }
  return out;
}
export function track(x, prof, opt = {}) { const fs = new FrameStream(SR, prof); const ag = new AutoGate(-56); const tr = new NoteTracker({ gate: -56, fmin: prof.fmin, pitched: prof.pitched, ...opt }); for (let i = 0; i < x.length; i += 1024) for (const f of fs.push(x.subarray(i, i + 1024), i / SR)) { tr.gate = ag.push(f); tr.push(f); } return tidy(tr.events.map(measure)); }
const PHR = {
  tuba: ['F1:4 G1:4 A1:4 Bb1:4 | C2:4 D2:4 E2:4 F2:4 | F1:8 F1:8 C2:8 C2:8 F2:4 r:4 | F2:8 A2:8 C3:8 F3:8 C3:2 | F1:2 (Bb1:4 C2:4) | Eb2:16 D2:16 C2:16 Bb1:16 F1:4 r:2', { clef: { s: 'F', l: 4 } }],
  klarinette: ['E3:4 G3:4 C4:4 E4:4 | G4:8 G4:8 C5:8 C5:8 E5:4 r:4 | (C5:8 D5:8 E5:8 F5:8) G5:2 | C6:16 B5:16 A5:16 G5:16 F5:16 E5:16 D5:16 C5:16 C5:2 | (E4:4 B4:4) C5:2', { tr: -2 }],
  horn: ['C4:4 G4:4 C5:4 E5:4 | G4:8 G4:8 G4:8 G4:8 C5:2 | (C5:8 D5:8 E5:8 F5:8) G5:2 | C3:2 G3:2 | C5:16 D5:16 E5:16 D5:16 C5:4 r:2', { tr: -7 }],
  floete: ['D4:4 F4:4 A4:4 D5:4 | A5:8 A5:8 D6:8 D6:8 F5:2 | (D5:8 E5:8 F5:8 G5:8) A5:2 | A5:16 G5:16 F5:16 E5:16 D5:4 r:2', {}],
  trompete: ['C4:4 E4:4 G4:4 C5:4 | G4:8 G4:8 C5:8 C5:8 E5:2 | (C5:8 D5:8 E5:8 F5:8) G5:2 | G5:16 F5:16 E5:16 D5:16 C5:4 r:2', { tr: -2 }],
  posaune: ['Bb2:4 D3:4 F3:4 Bb3:4 | F3:8 F3:8 Bb3:8 Bb3:8 D3:2 | (Bb2:8 C3:8 D3:8 Eb3:8) F3:2 | F3:16 Eb3:16 D3:16 C3:16 Bb2:4 r:2', { clef: { s: 'F', l: 4 } }],
  fagott: ['C2:4 G2:4 C3:4 E3:4 | G2:8 G2:8 C3:8 C3:8 E3:2 | (C3:8 D3:8 E3:8 F3:8) G3:2 | G3:16 F3:16 E3:16 D3:16 C3:4 r:2', { clef: { s: 'F', l: 4 } }],
  tenorsax: ['D4:4 F4:4 A4:4 D5:4 | A4:8 A4:8 D5:8 D5:8 F5:2 | (D5:8 E5:8 F5:8 G5:8) A5:2 | A5:16 G5:16 F5:16 E5:16 D5:4 r:2', { tr: -14 }],
  altsax: ['D4:4 F4:4 A4:4 D5:4 | A4:8 A4:8 D5:8 D5:8 F5:2 | (D5:8 E5:8 F5:8 G5:8) A5:2 | A5:16 G5:16 F5:16 E5:16 D5:4 r:2', { tr: -9 }],
  oboe: ['D4:4 F4:4 A4:4 D5:4 | A4:8 A4:8 D5:8 D5:8 F5:2 | (D5:8 E5:8 F5:8 G5:8) A5:2 | A5:16 G5:16 F5:16 E5:16 D5:4 r:2', {}],
};
if (process.argv[1].endsWith('bench-detect.mjs')) {
  const want = process.argv.slice(2); const all = { on: [], ct: [] };
  for (const [inst, [src, o]] of Object.entries(PHR)) { if (want.length && !want.includes(inst)) continue;
    const prof = PROFILES[inst]; const tl = buildTimeline(parse(src, o)); const P = { ...prof, pitched: true };
    for (const bpm of [60, 100, 140]) for (const v of [{}, { soft: true, noise: -52 }, ...(inst === 'tuba' ? [{ highpass: 150 }, { highpass: 150, quiet: 24, noise: -52 }] : [{ quiet: 24, noise: -52 }])]) {
      const E = expected(tl, (q) => 0.5 + ((q / PPQ) * 60) / bpm); const notes = E.map((e) => ({ on: e.on, len: e.legatoIn || e.art === 'legato' ? e.len : e.len * 0.88 - 0.01, midi: e.midi, legato: e.legatoIn }));
      const ev = track(perform(prof.sound, notes, v), { ...P, fmin: 440 * 2 ** ((Math.min(...E.map((e) => e.midi)) - 5 - 69) / 12) }); const r = { ...defaultRules(), ...PRESETS.normal }; const g = grade(E, ev, r); const on = g.notes.filter((n) => n.d.on !== undefined).map((n) => n.d.on * 1000); const ct = g.notes.filter((n) => n.d.cents !== undefined).map((n) => n.d.cents); const ln = g.notes.filter((n) => n.d.len).map((n) => n.d.len);
      all.on.push(...on); all.ct.push(...ct); const q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * p)]; const c = { ok: 0, bad: 0, unsure: 0 }; g.notes.forEach((n) => c[n.state]++);
      console.log(`${inst.padEnd(10)} ${bpm} ${JSON.stringify(v).padEnd(26)} grün ${c.ok} rot ${c.bad} grau ${c.unsure} extra ${g.extra.length} | Einsatz median ${median(on).toFixed(0)} ms, 5–95 % ${q(on, 0.05)?.toFixed(0)}…${q(on, 0.95)?.toFixed(0)} | Cent |95 %| ${q(ct.map(Math.abs), 0.95)?.toFixed(0)} | Länge ${q(ln, 0.05)?.toFixed(2)}…${q(ln, 0.95)?.toFixed(2)}`);
      const bad = g.notes.map((n, i) => (n.state !== 'ok' ? `${i}:${midiName(E[i].midi)} ${(E[i].len * 1000).toFixed(0)}ms ${n.why}${n.hint.map((h) => h.slice(0, 26))}${n.d.midi ? ' ' + n.d.midi.toFixed(1) : ''}` : 0)).filter(Boolean); if (bad.length) console.log('     ', bad.slice(0, 8).join(' | ')); if (process.env.X && g.extra.length) console.log('      extra', g.extra.map((e) => `${E[e.i].i}+${((e.on - E[e.i].on) * 1000).toFixed(0)}/${(E[e.i].len * 1000).toFixed(0)}:${e.midi.toFixed(1)}`).join(' '));
    }
  }
}
