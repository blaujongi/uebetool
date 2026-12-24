// Bereitet CC0-Einzeltöne (VSCO 2 CE, VCSL) für die App auf: schneiden, stimmen, pegeln, MP3.
// node tools/build-samples.mjs <vsco-repo> <vcsl-repo>
import { execFileSync } from 'node:child_process'; import { readdirSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'; import { join } from 'node:path';
import { yin, frameSize, median } from '../app/js/audio/pitch.js';
const [, , VS, VC] = process.argv; const SR = 44100;
const dec = (f) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 29 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
// Jede Aufnahme der Quelle wird genutzt. layers: [Muster im Dateinamen, Lautstärkestufe 0 bis 1]; weiche Töne behalten so ihre eigene Klangfarbe.
const S = [
  ['tuba', join(VS, 'Brass/Tuba/sus'), [[/_v1_/, 0.3], [/_v2_/, 0.6], [/_v3_/, 0.9]], 28, 420, 4.5, 'VSCO 2 CE'], ['horn', join(VS, 'Brass/F Horn/sus'), [[/_v1_/, 0.3], [/_v2_/, 0.6], [/_v3_/, 0.85], [/_v4_/, 1]], 45, 1000, 4.5, 'VSCO 2 CE'],
  ['klarinette', join(VS, 'Woodwinds/Clarinet/susLong'), [[/_v1_/, 0.3], [/_v2_/, 0.6], [/_v3_/, 0.9]], 120, 2400, 4.5, 'VSCO 2 CE'], ['oboe', join(VS, 'Woodwinds/Oboe/Sus'), [[/_v1_/, 0.35], [/_v3_/, 0.8]], 200, 2000, 4.5, 'VSCO 2 CE'],
  ['floete', join(VS, 'Woodwinds/Flute/susNV'), [[/_v1_/, 0.35], [/_v2_/, 0.8], [/_v3_/, 0.8]], 220, 3000, 4, 'VSCO 2 CE'], ['trompete', join(VS, 'Brass/Trumpet/sus'), [[/_v1_/, 0.35], [/_v3_/, 0.8]], 140, 1600, 4, 'VSCO 2 CE'], ['posaune', join(VS, 'Brass/Tenor Trombone/sus'), [[/_v1_/, 0.3], [/_v2_/, 0.6], [/_v3_/, 0.9]], 50, 800, 4, 'VSCO 2 CE'],
  ['fagott', join(VS, 'Woodwinds/Bassoon/sus'), [[/_v1_/, 0.35], [/_v2_/, 0.8]], 50, 900, 4, 'VSCO 2 CE'], ['saxophon', join(VC, 'Aerophones/Reed Aerophones/Tenor Saxophone/Non-Vibrato'), [[/_vl2_/, 0.4], [/_vl3_/, 0.8]], 90, 1100, 4, 'VCSL'], ['klavier', join(VC, 'Chordophones/Zithers/Grand Piano, Steinway B/Sus'), [[/_vl2_/, 0.35], [/_vl4_/, 0.8]], 26, 3000, 6, 'VCSL'],
];
const only = process.argv[4]?.split(',');
for (const [name, dir, layers, fmin, fmax, len, src] of S) {
  if (only && !only.includes(name)) continue; const out = join('app/samples', name); rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true }); const map = new Map();
  for (const f of readdirSync(dir).filter((x) => /\.wav$/.test(x))) {
    const lay = layers.findIndex(([re]) => re.test(f)); if (lay < 0) continue; const level = layers[lay][1];
    const x = dec(join(dir, f)); let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v));
    const env = (i) => { let s = 0; for (let k = i; k < i + 220; k++) s += (x[k] || 0) ** 2; return Math.sqrt(s / 220); };
    let a = 0; while (a < x.length && env(a) < pk * 0.012) a += 110; a = Math.max(0, a - 220);
    const y = x.slice(a, a + Math.round(len * SR)); const fs = frameSize(SR, fmin); const ms = [];
    for (let i = Math.round(SR * 0.25); i + fs < Math.min(y.length, SR * 2.2); i += 1500) { const p = yin(y.subarray(i, i + fs), SR, fmin, fmax); if (p.c > 0.8) ms.push(69 + 12 * Math.log2(p.f / 440)); }
    const m = median(ms); const midi = Math.round(m); const key = midi + '_' + level; if (!ms.length || map.has(key)) { console.log('  ausgelassen', name, f, ms.length); continue; }
    // Tonname im Dateinamen (Oktavzählung je Quelle verschieden) gegen Messung prüfen
    const nm = /_([A-G]#?)(-?\d)_/.exec(f); const pc = nm && 'C C#D D#E F F#G G#A A#B '.match(/../g).findIndex((s) => s.trim() === nm[1]); if (nm && ((midi % 12) + 12) % 12 !== pc) { console.log('  Ton passt nicht zum Namen', name, f, m.toFixed(2)); continue; }
    let s2 = 0; const from = Math.round(SR * 0.3), to = Math.min(y.length, Math.round(SR * (name === 'klavier' ? 0.9 : 1.6))); for (let i = from; i < to; i++) s2 += y[i] ** 2; const rms = Math.sqrt(s2 / (to - from)); let p2 = 0; for (const v of y) p2 = Math.max(p2, Math.abs(v)); const g = Math.min(0.13 / rms, 0.89 / p2);
    const n = y.length; const fo = Math.min(Math.round(SR * 0.25), n); for (let i = 0; i < n; i++) { y[i] *= g; if (i > n - fo) y[i] *= (n - i) / fo; }
    const body = Math.sqrt(s2 / (to - from)) * g; let on = 0; for (let i = 0; i < SR * 0.4; i += 55) { let s = 0; for (let k = i; k < i + 220; k++) s += y[k] ** 2; if (Math.sqrt(s / 220) > body * 0.4) { on = i / SR; break; } }
    const file = `${midi}${layers.length > 1 ? 'abcd'[lay] : ''}.mp3`; execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-b:a', '72k', join(out, file)], { input: Buffer.from(y.buffer, y.byteOffset, y.byteLength) });
    map.set(key, { m: midi, f: file, c: Math.round((m - midi) * 100), on: +on.toFixed(3), l: level, src: f });
  }
  const notes = [...map.values()].sort((a, b) => a.m - b.m || a.l - b.l); writeFileSync(join(out, 'index.json'), JSON.stringify({ name, src, license: 'CC0 1.0', notes })); console.log(name, notes.length, notes.map((n) => `${n.m}/${n.l}(${n.c}c,${Math.round(n.on * 1000)}ms)`).join(' '));
}
const P = 'app/samples/schlag'; mkdirSync(P, { recursive: true }); const wb = join(VC, 'Idiophones/Struck Idiophones/Woodblock'), sn = join(VC, 'Membranophones/Struck Membranophones/Snare Drum, Modern 1');
for (const [o, f, l] of [['holz', join(wb, 'wood_click_f_rr1.wav'), 0.25], ['holz2', join(wb, 'wood_click_mp.wav'), 0.25], ['snare', join(sn, 'Snare2_HitSN_v7_rr1_Mid.wav'), 0.6], ['snare2', join(sn, 'Snare2_HitSN_v5_rr1_Mid.wav'), 0.5]]) {
  const x = dec(f); let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); let a = 0; while (Math.abs(x[a]) < pk * 0.05) a++; const y = x.slice(Math.max(0, a - 20), a + Math.round(l * SR)); for (let i = 0; i < y.length; i++) { y[i] *= 0.85 / pk; if (i > y.length * 0.8) y[i] *= (y.length - i) / (y.length * 0.2); }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-b:a', '96k', join(P, o + '.mp3')], { input: Buffer.from(y.buffer) });
}
