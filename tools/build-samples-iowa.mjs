// Chromatische Einzeltöne der University of Iowa (MIS, Aufnahmen vor 2012) zerlegen: jeder Halbton in pp, mf und ff eine eigene Aufnahme.
// node tools/build-samples-iowa.mjs <ordner-mit-aiff> <ordner-mit-ergebnis-von-build-samples> [instrument,…]
// Die ältere Sammlung (VSCO 2 CE) füllt nur Lücken: Töne außerhalb des Tonumfangs und fehlende Lautstärkestufen.
import { execFileSync } from 'node:child_process'; import { readdirSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'; import { join } from 'node:path';
import { yin, frameSize, median } from '../app/js/audio/pitch.js'; import { makeLoop } from '../app/js/audio/engine.js';
const [, , SRC, OLD, only] = process.argv; const SR = 44100; const W = 441; const LEVEL = { pp: 0.3, mf: 0.6, ff: 0.95 };
const INS = { tuba: [/^Tuba\./, 28, 420], horn: [/^Horn\./, 45, 1000], klarinette: [/^BbClar\.(pp|mf|ff)/, 120, 2400], oboe: [/^Oboe\./, 200, 2200], floete: [/^Flute\.nonvib\./, 220, 3000], trompete: [/^Trumpet\.novib\./, 140, 1600], posaune: [/^TenorTrombone\./, 50, 800], fagott: [/^Bassoon\./, 50, 900] };
const NAME = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 }; const midiOf = (s) => { const m = /([A-G]b?)(\d)/.exec(s); return NAME[m[1]] + 12 * (+m[2] + 1); };
const dec = (f, input) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { input, maxBuffer: 1 << 29 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const enc = (y) => execFileSync('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-b:a', '80k', '-f', 'mp3', '-'], { input: Buffer.from(y.buffer, y.byteOffset, y.byteLength), maxBuffer: 1 << 26 });
const rmsOf = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += (x[i] || 0) ** 2; return Math.sqrt(s / Math.max(1, b - a)); };
/** Zerlegt eine Tonleiter an den leisesten Stellen, bis die erwartete Zahl aufsteigender Töne passt */
function split(x, want, first, fmin, fmax) {
  const e = []; for (let i = 0; i + W < x.length; i += W) e.push(rmsOf(x, i, i + W)); const ref = [...e].sort((a, b) => b - a)[Math.floor(e.length * 0.05)]; const fs = frameSize(SR, fmin);
  const pitch = ([a, b]) => { const ms = []; for (let i = (a + 15) * W; i + fs < Math.min(b * W, (a + 200) * W); i += 1500) { const p = yin(x.subarray(i, i + fs), SR, fmin, fmax); if (p.c > 0.8) ms.push(69 + 12 * Math.log2(p.f / 440)); } return ms.length > 4 ? median(ms) : null; };
  let best = null;
  for (let th = 0.01; th < 0.5; th *= 1.15) {
    const seg = []; let a = -1; let q = 0; e.forEach((v, i) => { if (v > ref * th) { if (a < 0) a = i; q = 0; } else if (a >= 0 && ++q > 5) { seg.push([a, i - q]); a = -1; } }); if (a >= 0) seg.push([a, e.length]);
    const notes = seg.filter(([p, r]) => r - p > 45).map((s) => ({ s, m: pitch(s) })).filter((n) => n.m !== null); const hit = new Map();
    for (const n of notes) { const k = Math.round(n.m); for (const t of [k, k - 1, k + 1]) if (!hit.has(t) && t >= first && t < first + want && Math.abs(n.m - t) < 1.1) { hit.set(t, n); break; } }
    const score = notes.length === want ? 1000 : hit.size - Math.abs(notes.length - want); if (!best || score > best.score) best = { score, notes, e, ref }; if (score === 1000) break;
  }
  return best;
}
for (const [name, [re, fmin, fmax]] of Object.entries(INS)) {
  if (only && !only.split(',').includes(name)) continue; const found = [];
  for (const f of readdirSync(SRC).filter((x) => re.test(x)).sort()) {
    const lay = /\.(pp|mf|ff)\./.exec(f)[1]; const r = f.match(/[A-G]b?\d/g).map(midiOf); const want = r.length > 1 ? r[1] - r[0] + 1 : 1; const x = dec(join(SRC, f)); const { notes, e } = split(x, want, r[0], fmin, fmax);
    if (notes.length !== want) console.log('  unvollständig', f, notes.length, 'von', want, notes.map((n) => n.m.toFixed(1)).join(' '));
    notes.forEach((n, i) => {
      // Bei vollständiger Leiter zählt die Reihenfolge, die Messung prüft sie nur; sonst zählt die Messung
      const t = notes.length === want ? r[0] + i : Math.round(n.m); if (Math.abs(n.m - t) > 1.1) { console.log('  Ton passt nicht', f, t, n.m.toFixed(2)); return; }
      let [a, b] = n.s; while (a > 0 && e[a - 1] < e[a] && e[a] > 1e-5 && n.s[0] - a < 12) a--; const mid = median(e.slice(a + 15, Math.max(a + 25, Math.round(a + (b - a) * 0.7)))); while (b > a + 60 && e[b - 1] < mid * 0.6) b--; // Ausklang weglassen, damit die Schleife nur gehaltenen Ton enthält
      // Sehr leise Töne schwellen langsam an: Einsatz dort setzen, wo der Ton 40 % seiner Lautstärke erreicht, Anlauf davor kürzen
      const full = rmsOf(x, Math.round((a + (b - a) * 0.45) * W), Math.round((a + (b - a) * 0.8) * W)); let st = a; while (st < b - 60 && rmsOf(x, st * W, (st + 3) * W) < full * 0.4) st++; a = Math.max(a, st - 12);
      // Spricht der Ton zuerst in der falschen Oktave an, diesen Anfang wegschneiden
      const fw = frameSize(SR, fmin); let good = -1; for (let k = st * W; k < (st + 40) * W && k + fw < b * W; k += 220) { const p = yin(x.subarray(k, k + fw), SR, fmin, fmax); if (p.c > 0.8 && Math.abs(Math.abs(69 + 12 * Math.log2(p.f / 440) - n.m) - 12) < 1) good = k + Math.round(fw / 2); } if (good > 0 && good / W < b - 60) { console.log('  Anfang in falscher Oktave gekürzt', f, t, Math.round((good / W - st) * 10), 'ms'); a = Math.ceil(good / W); }
      b = Math.min(b, a + 320); const y = x.slice(a * W, b * W); const peak = y.reduce((p, v) => Math.max(p, Math.abs(v)), 0); const body = rmsOf(y, Math.round(SR * 0.25), Math.round(y.length * 0.85)); const g = Math.min(0.13 / body, 0.89 / peak); const fo = Math.round(SR * 0.05);
      for (let k = 0; k < y.length; k++) { y[k] *= g; if (k < 88) y[k] *= k / 88; if (k > y.length - fo) y[k] *= (y.length - k) / fo; }
      let on = 0; for (let k = 0; k < SR * 0.4; k += 55) if (rmsOf(y, k, k + 220) > body * g * 0.4) { on = k / SR; break; }
      // Lautstärke des gehaltenen Teils glätten, sonst pulsiert die Schleife bei langen Tönen
      const H = Math.round(SR * 0.05); const lv = []; for (let k = 0; k <= y.length + H; k += H) lv.push(rmsOf(y, Math.max(0, k - H), Math.min(y.length, k + H))); const z = Float32Array.from(y); const s0 = SR * (on + 0.12); const s1 = y.length - fo - H;
      for (let k = Math.round(s0); k < y.length; k++) { const q = Math.min(k, s1) / H; const i0 = Math.floor(q); const v = lv[i0] + (lv[i0 + 1] - lv[i0]) * (q - i0); const w = Math.min(1, (k - s0) / (SR * 0.12)); z[k] = y[k] * Math.min(2, Math.max(0.5, (body * g) / (v + 1e-6))) ** (0.9 * w); } let p3 = 0; for (const v of z) p3 = Math.max(p3, Math.abs(v)); const g3 = Math.min(1, 0.9 / p3); for (let k = 0; k < y.length; k++) y[k] = z[k] * g3;
      // Verlässliche Tonhöhe aus dem gehaltenen Teil
      const fs = frameSize(SR, fmin); const ms = []; const cs = []; for (let k = Math.round(SR * 0.25); k + fs < y.length * 0.95; k += 1000) { const p = yin(y.subarray(k, k + fs), SR, fmin, fmax); cs.push(p.c); if (p.c > 0.8 && Math.abs(69 + 12 * Math.log2(p.f / 440) - n.m) < 0.7) ms.push(69 + 12 * Math.log2(p.f / 440)); } if (ms.length < 5) { console.log('  unsichere Tonhöhe', f, t, ms.length); return; }
      const bytes = enc(y); if (median(cs) < 0.93 || !makeLoop(dec('-', bytes), SR, 440 * 2 ** ((median(ms) - 69) / 12))) { console.log('  zu verrauscht oder nicht haltbar, Nachbarton übernimmt', f, t, median(cs).toFixed(2)); return; }
      found.push({ m: t, c: Math.round((median(ms) - t) * 100), on: +on.toFixed(3), l: LEVEL[lay], d: y.length / SR, snr: g, bytes, src: f });
    });
  }
  const iowa = found.length; const has = (l) => found.filter((n) => n.src.includes('.') && n.l === l && !n.old).map((n) => n.m); const cover = Object.fromEntries(Object.values(LEVEL).map((l) => [l, new Set(has(l))])); const all = new Set(found.map((n) => n.m)); const lo = Math.min(...all); const hi = Math.max(...all);
  const old = JSON.parse(readFileSync(join(OLD, name, 'index.json'))); for (const n of old.notes) { const l = n.l < 0.45 ? 0.3 : n.l < 0.7 ? 0.6 : 0.95; const near = [...cover[l]].some((m) => Math.abs(m - n.m) <= 1); if (n.m < lo || n.m > hi || !near) found.push({ ...n, l, old: true, bytes: readFileSync(join(OLD, name, n.f)) }); }
  found.sort((a, b) => a.m - b.m || a.l - b.l); const out = join('app/samples', name); rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true }); let at = 0; const notes = found.map((n) => { const o = { m: n.m, c: n.c, on: n.on, l: n.l, at, n: n.bytes.length, src: n.old ? 'VSCO 2 CE: ' + n.src : n.src }; at += n.bytes.length; return o; });
  writeFileSync(join(out, 'toene.bin'), Buffer.concat(found.map((n) => n.bytes))); writeFileSync(join(out, 'index.json'), JSON.stringify({ name, src: 'University of Iowa MIS, ergänzt durch VSCO 2 CE', license: 'frei nutzbar ohne Einschränkungen (University of Iowa); CC0 1.0 (VSCO 2 CE)', pack: 'toene.bin', notes }));
  const ms = [...new Set(found.map((n) => n.m))]; const gaps = ms.slice(1).map((m, i) => m - ms[i]).filter((d) => d > 1); const d = found.filter((n) => n.d); console.log(name, found.length, 'Aufnahmen,', iowa, 'neu,', (at / 1e6).toFixed(1), 'MB, Umfang', ms[0], '-', ms.at(-1), 'Lücken', gaps.join(' ') || 'keine', '| Stufen', Object.entries(cover).map(([l, s]) => l + ':' + s.size).join(' '), '| Dauer', Math.min(...d.map((n) => n.d)).toFixed(1), '-', Math.max(...d.map((n) => n.d)).toFixed(1), '| Cent max', Math.max(...d.map((n) => Math.abs(n.c))), '| Verstärkung max', Math.max(...d.map((n) => n.snr)).toFixed(0));
}
