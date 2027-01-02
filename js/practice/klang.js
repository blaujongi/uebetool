// Klang vergleichen: Teiltöne, Stimmung, Gleichmäßigkeit und Ansprache einzelner Töne, dazu Bewertung und Rangliste. Reine Rechnung, ohne Oberfläche.
export const PARTIALS = 10; export const REGISTERS = ['tief', 'mittel', 'hoch']; export const RATINGS = ['piano', 'forte', 'ansprache', 'klang'];
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length; const spread = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); }; const db = (x) => 10 * Math.log10(Math.max(x, 1e-14));
/** Leistung bei der Frequenz f (Hann-Fenster, Goertzel) */
function power(x, from, n, f, sr) { const w = (2 * Math.PI * f) / sr; const k = 2 * Math.cos(w); let a = 0; let b = 0; const v = (2 * Math.PI) / n; for (let i = 0; i < n; i++) { const c = x[from + i] * (0.5 - 0.5 * Math.cos(v * i)) + k * a - b; b = a; a = c; } return ((a * a + b * b - k * a * b) * 16) / (n * n) / 2; }
/** Grundfrequenz nahe f: grob in 5-Cent-Schritten, dann fein; mehrere Teiltöne zählen mit, weil der Grundton schwach sein kann */
function tune(x, from, n, f, sr, width = 70) {
  const score = (g) => { let s = 0; for (let h = 1; h <= 4 && g * h < sr * 0.45; h++) s += power(x, from, n, g * h, sr); return s; }; let best = f; let top = -1; for (let c = -width; c <= width; c += 5) { const g = f * 2 ** (c / 1200); const s = score(g); if (s > top) { top = s; best = g; } }
  const mid = best; for (let c = -5; c <= 5; c += 0.5) { const g = mid * 2 ** (c / 1200); const s = score(g); if (s > top) { top = s; best = g; } } return best;
}
/** Einen aufgenommenen Ton messen. x: Abtastwerte mit etwas Stille davor, f: Sollfrequenz. Liefert null, wenn kein klarer, lang genug gehaltener Ton da ist. */
export function measureTone(x, sr, f) {
  const hop = Math.round(sr * 0.01); const L = []; for (let i = 0; i + hop <= x.length; i += hop) { let s = 0; for (let j = 0; j < hop; j++) s += x[i + j] ** 2; L.push(db(s / hop)); } if (L.length < 60) return null;
  // Tiefe Töne schwanken innerhalb von 10 ms, daher über 30 ms glätten
  const S = L.map((_, i) => db(mean(L.slice(Math.max(0, i - 1), i + 2).map((d) => 10 ** (d / 10))))); const full = [...S].sort((a, b) => a - b)[Math.floor(S.length * 0.75)]; const quiet = [...S].sort((a, b) => a - b)[Math.floor(S.length * 0.03)]; if (full < -60) return null;
  let on = S.findIndex((d, i) => d > full - 20 && S[i + 5] > full - 20); if (on < 0) return null; const up = S.findIndex((d, i) => i >= on && d > full - 3); let off = S.length - 1; while (off > up && S[off] < full - 12) off--; const a = up + 12; const b = off - 8; if ((b - a) * hop < sr * 0.5) return null;
  const from = a * hop; const n = Math.min((b - a) * hop, Math.round(sr * 1.5)); const f0 = tune(x, from, Math.min(n, Math.round(sr * 0.6)), f, sr); const cents = 1200 * Math.log2(f0 / f); if (Math.abs(cents) > 68) return null;
  const w = Math.round(sr * 0.2); const course = []; for (let i = from; i + w <= from + n; i += w) course.push(1200 * Math.log2(tune(x, i, w, f0, sr, 30) / f)); const pw = []; const wide = Math.round(sr * 0.25);
  for (let h = 1; h <= PARTIALS; h++) { const g = f0 * h; if (g > sr * 0.45) { pw.push(null); continue; } let s = 0; let k = 0; for (let i = from; i + wide <= from + n; i += wide) { s += power(x, i, wide, g, sr); k++; } pw.push(s / k); }
  const sum = pw.reduce((s, p) => s + (p || 0), 0); const steady = S.slice(a, b); if (db(sum) < full - 10) return null; // überwiegend Geräusch oder ein anderer Ton
  return { cents, level: mean(steady), wobble: spread(course), sway: spread(steady), rise: on > 2 && quiet < full - 25 ? (up - on) * 10 : null, partials: pw.map((p) => (p === null ? null : db(p / sum))) };
}
/** Gezupfter oder angeschlagener Ton: glide = Tonhöhe kurz nach dem Anschlag gegenüber später, ring = Sekunden, bis der Ton 20 dB leiser ist */
export function measurePluck(x, sr, f) {
  const hop = Math.round(sr * 0.01); const L = []; for (let i = 0; i + hop <= x.length; i += hop) { let s = 0; for (let j = 0; j < hop; j++) s += x[i + j] ** 2; L.push(s / hop); } if (L.length < 80) return null; const S = L.map((_, i) => db(mean(L.slice(Math.max(0, i - 2), i + 3))));
  const high = Math.max(...S); const peak = S.findIndex((d) => d > high - 4); if (S[peak] < -58) return null; const floor = [...S].sort((a, b) => a - b)[Math.floor(S.length * 0.03)]; let end = peak; while (end < S.length - 1 && S[end + 1] > Math.max(floor + 6, S[peak] - 40)) end++; const a = peak + 8; if (end - a < 55) return null;
  const from = a * hop; const w = Math.round(sr * 0.25); const f0 = tune(x, from, 2 * w, f, sr); const cents = 1200 * Math.log2(f0 / f); if (Math.abs(cents) > 68) return null; const early = tune(x, from, w, f0, sr, 40); const late = tune(x, Math.min(end * hop - w, from + 2 * w), w, f0, sr);
  const pw = []; for (let h = 1; h <= PARTIALS; h++) pw.push(f0 * h > sr * 0.45 ? null : power(x, from, 2 * w, f0 * h, sr)); const sum = pw.reduce((s, p) => s + (p || 0), 0); if (db(sum) < db(mean(L.slice(a, a + 50))) - 10) return null;
  const ys = S.slice(a, end); const mx = (ys.length - 1) / 2; const my = mean(ys); const slope = (ys.reduce((s, y, i) => s + (i - mx) * (y - my), 0) / ys.reduce((s, _, i) => s + (i - mx) ** 2, 0)) * 100; // dB je Sekunde
  return { cents, level: S[peak], wobble: null, sway: null, rise: null, glide: 1200 * Math.log2(early / late), ring: Math.min(12, 20 / Math.max(0.5, -slope)), partials: pw.map((p) => (p === null ? null : db(p / sum))) };
}
/** Mehrere Aufnahmen desselben Tons zusammenfassen; noise: übliche Schwankung je Teilton in dB */
export function combine(takes) {
  const t = takes.filter(Boolean); if (!t.length) return null; const pick = (k) => { const v = t.map((q) => q[k]).filter((v2) => v2 !== null && v2 !== undefined); return v.length ? mean(v) : null; };
  return { n: t.length, cents: pick('cents'), level: pick('level'), wobble: pick('wobble'), sway: pick('sway'), rise: pick('rise'), glide: pick('glide'), ring: pick('ring'), drift: spread(t.map((q) => q.cents)), partials: t[0].partials.map((_, i) => { const v = t.map((q) => q.partials[i]).filter((v2) => v2 !== null); return v.length ? mean(v) : null; }), noise: t[0].partials.map((_, i) => { const v = t.map((q) => q.partials[i]).filter((v2) => v2 !== null); return v.length > 1 ? spread(v) : null; }) };
}
/** Unterschied zum Ausgangspunkt je Teilton. sure: größer als 3 dB und als die Schwankung beim Wiederholen */
export const compare = (a, base) => a.partials.map((p, i) => { const q = base.partials[i]; if (p === null || q === null) return null; const d = p - q; return { d, sure: Math.abs(d) >= Math.max(3, 2 * Math.hypot(a.noise[i] || 0, base.noise[i] || 0)) }; });
/** „heller“ und „dunkler“ aus den hohen Teiltönen (5 bis 10); sehr leise Teiltöne zählen nicht */
export function colour(a, base) { const D = compare(a, base); const v = D.map((x, i) => (x && i >= 4 && Math.max(a.partials[i], base.partials[i]) > -50 ? x.d : null)).filter((x) => x !== null); if (!v.length) return null; const m = mean(v); return m > 2 ? 'heller' : m < -2 ? 'dunkler' : 'ähnlich'; }
/* ---------- Bewertung, Stufen 1 (schwach) bis 4 (sehr gut) ---------- */
const grade = (v, [a, b, c]) => (v <= a ? 4 : v <= b ? 3 : v <= c ? 2 : 1);
/** Grenzen: Cent, Schwankung in Cent, Anstieg in ms. Vorschläge der App, keine Norm. */
export const LIMITS = { stimmung: [5, 10, 20], gleich: [2.5, 5, 9], ansprache: [60, 120, 220], halten: [3, 6, 12] };
/** Merkmale der Messung: gehaltene und gezupfte Töne */
export const CRITERIA = { hold: ['stimmung', 'gleich', 'ansprache'], pluck: ['halten', 'gleich', 'ausklang'] };
export const gradeTone = (m, longest = null) => (typeof m.ring !== 'number' ? { stimmung: grade(Math.abs(m.cents), LIMITS.stimmung), gleich: grade(Math.max(m.wobble, m.drift), LIMITS.gleich), ansprache: m.rise === null ? null : grade(m.rise, LIMITS.ansprache) }
  // Wie lange eine Saite klingt, hängt vom Ton ab: Maßstab ist der längste Ausklang desselben Tons im Vergleich
  : { halten: grade(Math.abs(m.glide), LIMITS.halten), gleich: grade(m.drift, LIMITS.gleich), ausklang: longest === null ? null : grade(-m.ring / longest, [-0.85, -0.7, -0.5]) });
export const stage = (v) => (v === null ? null : v >= 3.5 ? 4 : v >= 2.5 ? 3 : v >= 1.5 ? 2 : 1); const avg = (a) => { const v = a.filter((x) => x !== null && x !== undefined); return v.length ? mean(v) : null; };
/** tones: [{ reg: 0|1|2, m: combine(...) }] → Matrix Merkmal × Lage; mehrere Töne einer Lage werden gemittelt */
export function objective(tones, longest = {}) { const g = tones.filter((t) => t.m).map((t) => ({ reg: t.reg, ...gradeTone(t.m, longest[t.midi] ?? null) })); const pluck = tones.some((t) => typeof t.m?.ring === 'number'); const grid = {}; for (const k of CRITERIA[pluck ? 'pluck' : 'hold']) grid[k] = [0, 1, 2].map((r) => avg(g.filter((t) => t.reg === r).map((t) => t[k]))); return { grid, value: avg(Object.values(grid).flat()) }; }
/** Längster Ausklang je Ton, sobald mindestens zwei verglichen werden */
export function longestRing(items) { const o = {}; const n = {}; for (const it of items) for (const t of it.tones) if (typeof t.m?.ring === 'number') { o[t.midi] = Math.max(o[t.midi] || 0, t.m.ring); n[t.midi] = (n[t.midi] || 0) + 1; } for (const k of Object.keys(o)) if (n[k] < 2) delete o[k]; return o; }
/** Eigener Eindruck: das selbst vergebene „Gesamt“, sonst der Durchschnitt der ausgefüllten Felder */
export const subjective = (e) => (e ? e.gesamt ?? avg(RATINGS.flatMap((k) => e[k] || [])) : null);
/** Rangliste. items: [{ id, tones, eindruck }]; tie: fast gleichauf mit dem nächsten; apart: Eindruck und Messung weit auseinander */
export function ranking(items) {
  const long = longestRing(items); const L = items.map((it) => { const obj = objective(it.tones, long); const s = subjective(it.eindruck); const o = obj.value; return { id: it.id, subj: s, obj: o, grid: obj.grid, total: avg([s, o]), only: s === null ? 'obj' : o === null ? 'subj' : null, apart: s !== null && o !== null && Math.abs(s - o) >= 1.5 }; }).sort((a, b) => (b.total ?? -1) - (a.total ?? -1));
  L.forEach((x, i) => { x.tie = i + 1 < L.length && x.total !== null && L[i + 1].total !== null && x.total - L[i + 1].total < 0.25; }); return L;
}
/* ---------- Kalibrierung (freiwillig) ---------- */
/** Reihenfolge der Blindprobe: höchstens max verschiedene, eines kommt doppelt, nie direkt hintereinander (ab zwei verschiedenen) */
export function blindOrder(ids, max = 6, rnd = Math.random) { const L = [...ids]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } L.length = Math.min(L.length, max); const n = L.length; if (n < 2) return L; const i = Math.floor(rnd() * (n - 1)); L.splice(i + 2 + Math.floor(rnd() * (n - 1 - i)), 0, L[i]); return L; }
/** runs: [{ id, v }] in gespielter Reihenfolge, open: { id: offener Eindruck }. diff: Abstand der beiden Urteile über dasselbe; off: mittlerer Abstand zum offenen Eindruck */
export function blindResult(runs, open = {}) { const by = {}; for (const r of runs) (by[r.id] ||= []).push(r.v); const twice = Object.keys(by).find((k) => by[k].length > 1); if (!twice) return null; const [a, b] = by[twice]; const diff = Math.abs(a - b); const d = Object.entries(by).filter(([k]) => typeof open[k] === 'number').map(([k, v]) => Math.abs(mean(v) - open[k])); return { twice, a, b, diff, level: diff === 0 ? 'gleich' : diff === 1 ? 'nah' : 'weit', off: d.length ? mean(d) : null, by }; }
/** Grenzen der Kontrollmessung, ebenfalls Vorschläge: Cent, dB, Zahl deutlich veränderter Teiltöne */
export const DRIFT = { cents: 10, level: 6, partials: 3 };
/** Dasselbe Blatt am Anfang und am Ende. tones: [{ midi, a, b }] mit combine(...); je Ton, was sich deutlich geändert hat */
export function checkDrift(tones) { return tones.filter((t) => t.a && t.b).map(({ midi, a, b }) => { const dc = b.cents - a.cents; const dl = b.level - a.level; const n = compare(b, a).filter((x, i) => x && x.sure && Math.max(a.partials[i], b.partials[i]) > -50).length; return { midi, cents: Math.abs(dc) > DRIFT.cents ? dc : null, level: Math.abs(dl) > DRIFT.level ? dl : null, tint: n >= DRIFT.partials }; }).map((r) => ({ ...r, ok: r.cents === null && r.level === null && !r.tint })); }
