// Tendenzen: Was wiederholt sich über viele Töne? Nur Rechnen. Aussagen erst ab genug sicher erkannten Tönen.
const sort = (l) => [...l].sort((a, b) => a - b); export const median = (l) => { const s = sort(l); const n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : 0; }; const iqr = (l) => { const s = sort(l); return s.length > 3 ? s[Math.floor(s.length * 0.75)] - s[Math.floor(s.length * 0.25)] : 0; };
const pack = (l, k = 1) => [l.length, Math.round(median(l) * k)];
/** Messungen einer Sitzung zusammenfassen. dev: [{ m: MIDI klingend, c: Cent, on: Sekunden, takt, kurz }]; kurz: kürzer als ein Schlag */
export function condense(dev) {
  const by = (l, k) => { const o = {}; for (const x of l) (o[x[k]] ||= []).push(x); return o; }; const T = dev.filter((x) => Number.isFinite(x.on)); const C = dev.filter((x) => Number.isFinite(x.c) && Math.abs(x.c) <= 60); const on = T.map((x) => x.on);
  return { t: pack(on, 1000), iq: Math.round(iqr(on) * 1000), kurz: pack(T.filter((x) => x.kurz).map((x) => x.on), 1000), lang: pack(T.filter((x) => !x.kurz).map((x) => x.on), 1000), takte: Object.fromEntries(Object.entries(by(T, 'takt')).map(([k, l]) => [k, pack(l.map((x) => x.on), 1000)])), toene: Object.fromEntries(Object.entries(by(C, 'm')).map(([k, l]) => [k, pack(l.map((x) => x.c))])) };
}
/** Mehrere Sitzungen verbinden; Mittelwerte nach Zahl der Töne gewichtet */
export function merge(list) {
  const add = (a, b) => { const n = a[0] + b[0]; return n ? [n, (a[0] * a[1] + b[0] * b[1]) / n] : [0, 0]; }; const maps = (k) => { const o = {}; for (const x of list) for (const [i, v] of Object.entries(x[k])) o[i] = add(o[i] || [0, 0], v); return o; };
  const sum = (k) => list.reduce((a, x) => add(a, x[k]), [0, 0]); return { t: sum('t'), iq: list.length ? Math.max(...list.map((x) => x.iq)) : 0, kurz: sum('kurz'), lang: sum('lang'), takte: maps('takte'), toene: maps('toene') };
}
const LIMIT = { ms: 30, runs: 20, bar: 35, cent: 8 };
/** Sätze für die Anzeige. o.name(midi) Tonname wie notiert, o.pitch: Tonhöhe sinnvoll?, o.bars: Takte einzeln nennen? */
export function tendencies(T, { name, pitch = true, bars = true } = {}) {
  const out = []; const ms = (v) => `${Math.round(Math.abs(v))} Millisekunden`; if (!T) return out;
  if (T.t[0] >= 12) {
    const all = T.t[1]; if (Math.abs(all) >= LIMIT.ms) out.push({ kind: 'zeit', text: all < 0 ? `Es eilt: Einsätze meist ${ms(all)} zu früh` : `Es schleppt: Einsätze meist ${ms(all)} zu spät`, hint: T.iq < 40 ? 'Sehr gleichmäßig verschoben. Das kann auch am Gerät liegen: unter „Instrumente“ die Verzögerung messen.' : '' });
    const d = T.kurz[1] - T.lang[1]; if (T.kurz[0] >= 8 && T.lang[0] >= 8 && Math.abs(d) >= LIMIT.runs) out.push({ kind: 'zeit', text: d < 0 ? `Schnelle Noten eilen, ${ms(d)} früher als die langen` : `Schnelle Noten schleppen, ${ms(d)} später als die langen` });
    if (bars) for (const [k, [n, v]] of Object.entries(T.takte).filter(([, x]) => x[0] >= 3 && Math.abs(x[1] - all) >= LIMIT.bar).sort((a, b) => Math.abs(b[1][1] - all) - Math.abs(a[1][1] - all)).slice(0, 2)) { void n; out.push({ kind: 'takt', takt: k, text: `Takt ${k} ${v < all ? 'eilt' : 'schleppt'}, ${ms(v - all)} gegen den Rest` }); }
  }
  if (pitch) {
    const L = Object.entries(T.toene).map(([m, [n, c]]) => ({ m: +m, n, c })).filter((x) => x.n >= 3); const N = L.reduce((a, x) => a + x.n, 0); const mean = N ? L.reduce((a, x) => a + x.n * x.c, 0) / N : 0; const dir = (c) => `${Math.round(Math.abs(c))} Cent zu ${c > 0 ? 'hoch' : 'tief'}`;
    if (N >= 12 && L.length > 2 && Math.abs(mean) >= LIMIT.cent && L.filter((x) => x.c * mean > 0).length >= 0.75 * L.length) out.push({ kind: 'ton', text: `Insgesamt ${dir(mean)}`, hint: 'Zuerst nachstimmen, danach auf einzelne Töne achten.' });
    for (const x of L.filter((q) => Math.abs(q.c) >= LIMIT.cent && Math.abs(q.c - (out.some((y) => /^Insgesamt/.test(y.text)) ? mean : 0)) >= LIMIT.cent).sort((a, b) => Math.abs(b.c) - Math.abs(a.c)).slice(0, 4)) out.push({ kind: 'ton', midi: x.m, text: `${name(x.m)} meist ${dir(x.c)}` });
  }
  return out;
}
/** Ältere Sitzungen enthalten nur den letzten Durchlauf */
export const fromDetail = (d) => (d?.notes?.length ? condense(d.notes.filter((n) => n.state !== 'unsure' && n.d).map((n) => ({ m: n.midi, c: n.d.cents, on: n.d.on, takt: n.takt, kurz: false }))) : null);
export const ofSession = (r) => r.tend || fromDetail(r.detail);
