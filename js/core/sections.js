// Übeabschnitte aus einer Texteingabe: „3-13, 22-29“, „Start bis Doppelstrich“, „A bis 4. Takt in B“, „Zeile 3 und Takte 1-2 in Zeile 4“
import { beatTick, onsets, partial, sameSpan, tidySpan } from './stelle.js';
const NUM = { null: 0, ein: 1, eins: 1, eine: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, sechzehn: 16, siebzehn: 17 };
const TENS = { zwanzig: 20, dreißig: 30, dreissig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/** Deutsches Zahlwort bis 999, sonst null */
export function wordNumber(w) {
  if (has(NUM, w)) return NUM[w]; if (has(TENS, w)) return TENS[w]; const h = /^(.*?)hundert(?:und)?(.*)$/.exec(w); if (h) { const a = h[1] ? wordNumber(h[1]) : 1; const b = h[2] ? wordNumber(h[2]) : 0; return a === null || b === null ? null : a * 100 + b; }
  const t = /^(.+)und(.+)$/.exec(w); if (t && has(TENS, t[2]) && has(NUM, t[1])) return TENS[t[2]] + NUM[t[1]]; const z = /^(.+)zehn$/.exec(w); return z && has(NUM, z[1]) ? 10 + NUM[z[1]] : null;
}
export function ordinal(w) { const s = { erst: 1, dritt: 3, siebt: 7, acht: 8 }; const m = /^(.+?)e[nrsm]?$/.exec(w); if (!m) return null; if (has(s, m[1])) return s[m[1]]; const st = m[1].replace(/st$/, ''); if (st !== m[1] && (wordNumber(st) || 0) >= 20) return wordNumber(st); const t = m[1].replace(/t$/, ''); return t !== m[1] ? wordNumber(t) : null; }
const WORDS = [
  ['bar', /^(takt|takte|takten|takts|taktes|t\.?)$/], ['line', /^(noten)?(zeilen?|systeme?|systems|systemen|reihen?)$|^z\.$/], ['page', /^(seiten?|s\.)$/], ['sec', /^(abschnitte?n?|abschnitts|teile?n?|teils|buchstaben?|studierziffer|ziffer)$/],
  ['dbl', /^(doppelstrich(e|en|s|es)?|doppeltaktstrich(e|s)?|doppellinie)$/], ['start', /^(start|anfang|beginn|stückanfang)$/], ['end', /^(ende|schluss|schluß|stückende)$/], ['up', /^auftakt$/], ['to', /^(bis|-)$/], ['from', /^(ab|vom)$/], ['von', /^von$/], ['in', /^(in|im|auf|aus)$/], ['and', /^(und|\+|&)$/], ['last', /^letzte[rnsm]?$/], ['before', /^(vor|vorm)$/],
  ['', /^(der|die|das|dem|den|des|zu|zum|zur|nach|ganze[rnsm]?|einschließlich|inklusive|inkl\.?|incl\.?|mit|nur|bitte|üben|taktart|nummer|nr\.?)$/],
];
// Zählzeiten: „Takt 4, Zählzeit 2 und“, „4 (ab 2 und)“, „4:2+“. „und“ gehört nur dann zur Zählzeit, wenn danach nichts Neues beginnt.
const SUB = '(?:\\s*(und|\\+|&)\\s*(?:([ea])(?![a-zäöüß]))?|\\s*([ea])(?![a-zäöüß])|\\s*triole\\s*([23]))?'; const NEXT = '(?=\\s*(?:$|[,;\\n)\\-]|(?:bis|in|im|von)(?![a-zäöüß])))'; const COUNT = '(?:z(?:ä|ae|a)hl[a-zäöü]*|zz\\.?|schlag(?:zeit)?)'; const DIGIT = '(\\d+|eins?|zwei|drei|vier|fünf|sechs|sieben|acht|neun)';
const share = (und, more, single, tri) => (tri ? (+tri === 2 ? 1 / 3 : 2 / 3) : und ? (more ? 0.75 : 0.5) : single === 'e' ? 0.25 : single === 'a' ? 0.75 : 0);
/** Zählzeiten vorab in ein festes Zeichen übersetzen: @Zählzeit@Zwölftel */
function beats(text) {
  let t = text.toLowerCase().replace(/[–—−‐‑]/g, '-').replace(/(\d+)\.\s*(?:zählzeit|schlag)(?![a-zäöü])/g, 'zählzeit $1').replace(new RegExp(`([\\da-z])\\s*,?\\s*(?:ab|auf)\\s+(?=${COUNT})`, 'g'), '$1 '); const mark = (n, ...s) => ` @${wordNumber(n) ?? +n}@${Math.round(share(...s) * 12)} `;
  const each = (re, f) => { t = t.replace(new RegExp(re + SUB + NEXT, 'g'), f).replace(new RegExp(re, 'g'), (...m) => f(...m.slice(0, -2), undefined, undefined, undefined, undefined)); };
  t = t.replace(new RegExp(`(\\d)\\s*\\(\\s*(?:${COUNT}\\s*)?(\\d+)${SUB}\\s*-\\s*(\\d+)${SUB}\\s*\\)`, 'g'), (_, bar, n, a, b, c, d, m, e, f, g, i) => `${bar}${mark(n, a, b, c, d)}- ${mark(m, e, f, g, i)}`);
  t = t.replace(new RegExp(`(\\d)\\s*\\(\\s*(ab|bis)?\\s*(?:${COUNT}\\s*)?(\\d+)${SUB}\\s*\\)`, 'g'), (_, bar, w, n, ...s) => `${bar}${mark(n, ...s.slice(0, 4))}${w === 'bis' ? '! ' : ''}`);
  each(`(\\d)\\s*:\\s*(\\d+)`, (_, bar, n, ...s) => `${bar}${mark(n, ...s.slice(0, 4))}`); each(`,?\\s*(?<![a-zäöüß])${COUNT}\\s*${DIGIT}`, (_, n, ...s) => mark(n, ...s.slice(0, 4))); return t;
}
function tokens(text) {
  const t = text.toLowerCase().replace(/[–—−‐‑]/g, '-').replace(/[()„“"]/g, ' ').replace(/doppelte[rnms]?\s+(takt)?strich/g, 'doppelstrich').replace(/(\d+)\s*\/\s*(\d+)\s*-?\s*(takt(es|s|e)?|teil|abschnitt)?/g, ' $1/$2 ').replace(/\b([a-z])\s*-\s*(teil|abschnitt)/g, '$1 $2').replace(/\bt\.\s*(?=\d)/g, 't ').replace(/(\d)\.(?=\d)/g, '$1. ').replace(/([-+&])/g, ' $1 ');
  return t.split(/\s+/).filter(Boolean).map((w) => {
    const bt = /^@(\d+)@(\d+)$/.exec(w); if (bt) return { k: 'beat', n: +bt[1], f: bt[2] / 12 }; if (w === '!') return { k: 'last1' };
    const ts = /^(\d+)\/(\d+)$/.exec(w); if (ts) return { k: 'time', b: +ts[1], bt: +ts[2] }; if (/^\d+\.$/.test(w)) return { k: 'ord', n: parseInt(w, 10) }; if (/^\d+$/.test(w)) return { k: 'num', n: +w };
    for (const [k, re] of WORDS) if (re.test(w)) return { k, w }; if (/^[a-z]\d?\.?$/.test(w)) return { k: 'let', c: w.replace('.', '').toUpperCase() };
    const n = wordNumber(w); if (n !== null) return { k: 'num', n }; const o = ordinal(w); if (o) return { k: 'ord', n: o }; throw new Error(`„${w}“ verstehe ich nicht.`);
  }).filter((x) => x.k);
}
const KIND = { bar: 'Takt', line: 'Zeile', page: 'Seite', sec: 'Abschnitt' };
/** Gliederung des Stücks: Zeilen, Seiten, Abschnitte, Taktarten, Doppelstriche als Taktbereiche (Index, einschließlich) */
export function outline(score, rows = null) {
  const M = score.measures; const N = M.length; const cut = (f) => { const at = [0]; for (let i = 1; i < N; i++) if (f(M[i], i)) at.push(i); return at.map((lo, k) => ({ lo, hi: (at[k + 1] ?? N) - 1 })); };
  const sig = []; M.forEach((m, i) => { const t = m.time || (i ? null : { b: 4, bt: 4 }); const p = sig[sig.length - 1]; if (t && (!p || p.b !== t.b || p.bt !== t.bt)) sig.push({ lo: i, hi: i, b: t.b, bt: t.bt }); else p.hi = i; });
  const marks = M.some((m) => m.mark); const line = cut((m) => m.sys || m.page); const sec = cut((m, i) => (marks ? m.mark : M[i - 1].bar === 'double')); let k = 0;
  // Einzelne Seite aus einem längeren Stück: Die Buchstaben zählen ab dem angegebenen Abschnitt, ohne Angabe sind sie unbekannt
  const base = score.firstSection ? score.firstSection.charCodeAt(0) : (score.firstNumber || 1) > 1 ? 0 : 65; const lost = !marks && !base;
  sec.forEach((s, i) => { s.name = marks ? (M[s.lo].mark || (i ? '' : score.firstSection) || '').toUpperCase() : lost ? '' : String.fromCharCode(65 + ((base - 65 + k++) % 26)); });
  return { all: { lo: 0, hi: N - 1 }, line: line.length > 1 || !rows ? line : rows, page: cut((m) => m.page), sec, marks, lost, page0: (score.firstPage || 1) - 1, sig, dbl: M.map((m, i) => (m.bar === 'double' || m.bar === 'final' || i === N - 1 ? i : -1)).filter((i) => i >= 0), real: M.some((m, i) => m.bar === 'double' && i < N - 1) };
}
/** Eine Stelle lesen: Zählwörter, Bezeichnung und Ziel, danach wahlweise „in …“ */
function readPoint(T, i) {
  const p = { ns: [] }; let j = i; for (; j < T.length; j++) {
    const x = T[j]; if (x.k === 'beat') { if (p.beat) break; p.beat = x; if (T[j + 1]?.k === 'last1') { p.end = true; j++; } continue; } if (x.k === 'before') { p.before = true; continue; } if (['start', 'end', 'up', 'dbl', 'bar', 'line', 'page', 'sec'].includes(x.k)) { if (p.kind && !(p.c && x.k === 'sec' && !p.kw)) break; p.kind = x.k; p.kw = true; continue; }
    if (x.k === 'time') { if (p.kind) break; p.kind = 'time'; p.sig = x; continue; } if (x.k === 'let') { if (p.c) break; p.c = x.c; p.kind ||= 'sec'; continue; } if (x.k === 'ord' || x.k === 'num' || x.k === 'last') { if (x.k === 'num' && p.ns.some((q) => q.k === 'num')) break; p.ns.push(x); continue; } break;
  }
  if (j === i) return null; if (T[j]?.k === 'in' || (T[j]?.k === 'von' && j > i)) { const r = readPoint(T, j + 1); if (!r) throw new Error('Nach „in“ fehlt die Stelle, zum Beispiel „in Zeile 4“.'); p.in = r.p; j = r.j; } return { p, j };
}
function resolve(p, score, o, ctx = {}) {
  const M = score.measures; const S = p.in ? resolve(p.in, score, o) : o.all; const whole = !p.in; const inside = (l) => l.filter((r) => r.lo <= S.hi && r.hi >= S.lo).map((r) => ({ ...r, lo: Math.max(r.lo, S.lo), hi: Math.min(r.hi, S.hi) })); const ord = p.ns.find((x) => x.k === 'ord'); const num = p.ns.find((x) => x.k === 'num'); const last = p.ns.find((x) => x.k === 'last'); const n = (num || ord)?.n;
  const nth = (list, what) => { const k = last ? list.length : n ?? 1; const r = list[k - 1]; if (!r) throw new Error(list.length ? `${what} ${k} gibt es nicht (1 bis ${list.length}).` : `${what} ist in diesem Stück nicht erkannt.`); return r; };
  const from = ctx.after ?? -1; const kind = p.kind || 'bar';
  if (kind === 'start') return { lo: S.lo, hi: S.lo }; if (kind === 'end') return { lo: S.hi, hi: S.hi }; if (kind === 'up') { if (!M[0].pickup) throw new Error('Dieses Stück hat keinen Auftakt.'); return { lo: 0, hi: 0 }; }
  if (kind === 'dbl') { if (!o.real) throw new Error('In diesem Stück ist kein Doppelstrich erkannt. Du kannst ihn unter „Bearbeiten“ ergänzen.'); const l = o.dbl.filter((i) => i >= S.lo && i <= S.hi && (ctx.end || i < M.length - 1)); const pick = n === undefined && !last && ctx.end ? l.filter((i) => i >= from) : l; const i = nth(pick.map((x) => ({ x })), 'Doppelstrich').x; return ctx.alone ? { lo: (o.dbl.filter((d) => d < i).pop() ?? -1) + 1, hi: i } : ctx.end ? { lo: i, hi: i } : { lo: i + 1, hi: i + 1 }; }
  if (kind === 'time') { const l = inside(o.sig.filter((r) => r.b === p.sig.b && r.bt === p.sig.bt)); const name = `${p.sig.b}/${p.sig.bt}`; if (!l.length) throw new Error(`Einen ${name}-Takt gibt es hier nicht (vorhanden: ${[...new Set(o.sig.map((r) => `${r.b}/${r.bt}`))].join(', ')}).`); return nth(n === undefined && ctx.end ? (l.some((r) => r.hi >= from) ? l.filter((r) => r.hi >= from) : l) : l, `${name}-Takt`); }
  if (kind === 'sec') { const l = inside(o.sec); if (p.c) { const r = l.find((x) => x.name === p.c); if (!r && o.lost) throw new Error('Trage unter „Taktzahlen“ den ersten Abschnitt der Seite ein, zum Beispiel C.'); if (!r) throw new Error(o.sec.length < 2 && !o.marks ? 'Abschnitte A, B, … beginnen nach einem Doppelstrich. In diesem Stück ist keiner erkannt.' : `Abschnitt ${p.c} gibt es nicht (vorhanden: ${o.sec.map((x) => x.name).filter(Boolean).join(', ')}).`); return r; } if (o.marks && n !== undefined && o.sec.some((x) => /^\d+$/.test(x.name))) { const r = l.find((x) => x.name === String(n)); if (!r) throw new Error(`Abschnitt ${n} gibt es nicht (vorhanden: ${o.sec.map((x) => x.name).filter(Boolean).join(', ')}).`); return r; } return nth(l, 'Abschnitt'); }
  if (kind === 'page' && o.page0 && !last) { const l = o.page; const r = n === undefined ? l[0] : l[n - 1 - o.page0]; if (!r) throw new Error(`Seite ${n} gehört nicht zu diesem Stück (${o.page0 + 1} bis ${o.page0 + l.length}).`); return r; }
  if (kind === 'line' || kind === 'page') return nth(inside(o[kind]), KIND[kind]);
  // Takte: gezählt wird im ganzen Stück nach Taktnummer, in einer Zeile oder einem Abschnitt von dessen Beginn an
  const first = p.ns[0]; if (p.ns.length > 1 && (first.k === 'last' || (first.k === 'ord' && first.n === 1))) { const c = p.ns[1].n; return first.k === 'last' ? { lo: Math.max(S.lo, S.hi - c + 1), hi: S.hi } : { lo: S.lo, hi: Math.min(S.hi, S.lo + c - 1 + (S.lo === 0 && M[0].pickup ? 1 : 0)) }; }
  if (last) return { lo: S.hi, hi: S.hi }; if (n === undefined) return { ...S }; const abs = M.findIndex((m) => m.n === n); if (whole) { if (abs < 0) throw new Error(`Takt ${n} gibt es nicht (${M[0].n || M[1]?.n || 1} bis ${M[M.length - 1].n}).${o.sec.some((x) => x.name === String(n)) ? ` Den Abschnitt erreichst du mit „Abschnitt ${n}“.` : ''}`); return { lo: abs, hi: abs }; }
  const lo = S.lo + (S.lo === 0 && M[0].pickup ? 1 : 0); const i = lo + n - 1; if (n > 0 && i <= S.hi) return { lo: i, hi: i }; if (abs >= S.lo && abs <= S.hi) return { lo: abs, hi: abs }; throw new Error(`Dort gibt es nur ${S.hi - lo + 1} Takte.`);
}
/** Ein Stück der Eingabe („Takt 3 bis 13“) mit Beginn und Ende */
function readRange(T) {
  let i = 0; const r = {}; if (T[0]?.k === 'von' || T[0]?.k === 'from') { r.open = T[0].k === 'from'; i++; }
  if (T[i]?.k === 'to') { i++; r.a = { ns: [], kind: 'start' }; } else { const x = readPoint(T, i); if (!x) throw new Error('Hier fehlt eine Stelle, zum Beispiel „3-13“.'); r.a = x.p; i = x.j; if (T[i]?.k === 'from' || (T[i]?.k === 'von')) { const c = r.a.ns.find((q) => q.k === 'num'); const y = readPoint(T, i + 1); if (!c || !y) throw new Error('Schreibe zum Beispiel „8 Takte ab Takt 5“.'); r.count = c.n; r.a = y.p; i = y.j; } if (i >= T.length) return r; if (T[i].k !== 'to') throw new Error('Trenne mehrere Abschnitte bitte mit Komma.'); i++; }
  if (i >= T.length) { r.b = { ns: [], kind: 'end' }; return r; } const y = readPoint(T, i); if (!y) throw new Error('Nach „bis“ fehlt die Stelle.'); if (y.j < T.length) throw new Error('Trenne mehrere Abschnitte bitte mit Komma.'); r.b = y.p;
  // „Takt 4, Zählzeit 2 bis Zählzeit 4“ bleibt im selben Takt, „Zählzeit 2 bis 4 in Takt 5“ meint zwei Zählzeiten
  const only = (p) => p.beat && !p.kind && !p.ns.length && !p.c; if (only(r.a) && !r.b.kind && !r.b.beat && r.b.ns.length === 1 && r.b.ns[0].k === 'num') { r.b.beat = { n: r.b.ns[0].n, f: 0 }; r.b.ns = []; } if (only(r.a) && !r.a.in && r.b.in) r.a.in = r.b.in; if (only(r.b) && !r.b.in) { r.b.same = true; return r; }
  // „3. bis 4. Zeile“ und „Zeile 3 bis 4“: die Bezeichnung gilt für beide Zahlen, ebenso „in …“ bei „Takte 2-3 in Zeile 4“
  const { a, b } = r; const bare = !a.kind || !b.kind; if (!a.kind && !a.in && b.kind && KIND[b.kind] && !b.c) a.kind = b.kind; else if (!b.kind && KIND[a.kind] && !a.c) b.kind = a.in ? 'bar' : a.kind; if (bare && b.in && !a.in && (a.kind || 'bar') === (b.kind || 'bar')) a.in = b.in; return r;
}
/** Bereich samt Stellen mitten im Takt */
function span(r, score, o) {
  const s = bars(r, score, o); const a = r.a.beat; const b = r.b?.beat; if (!a && !b) return s; const at = (x, mi) => beatTick(score, mi, x.n, x.f); if (a && !r.a.end) s.fromAt = at(a, s.from); if (r.a.end) s.toAt = at(a, s.to); if (b) { let z = at(b, s.to); if (r.b.before) { const L = onsets(score, s.to).filter((x) => x < z - 2); if (L.length) z = L.pop(); else if (s.to > s.from) { s.to--; z = null; } } s.toAt = z; }
  if (s.from === s.to && (s.toAt ?? 1e9) < (s.fromAt || 0)) throw new Error('Das Ende liegt vor dem Anfang.'); return tidySpan(score, s);
}
function bars(r, score, o) {
  const a = resolve(r.a, score, o, { alone: !r.b && !r.open && !r.count, end: !r.b && !r.open && !r.count }); if (r.count) return { from: a.lo, to: Math.min(o.all.hi, a.lo + r.count - 1) }; if (r.open && !r.b) return { from: a.lo, to: o.all.hi }; if (!r.b) return { from: a.lo, to: a.hi }; if (r.b.same) return { from: a.lo, to: a.lo };
  const b = resolve(r.b, score, o, { end: true, after: a.lo }); const hi = r.b.before && r.b.kind !== 'dbl' && !r.b.beat ? b.lo - 1 : b.hi; if (hi < 0) throw new Error('Davor gibt es keinen Takt.'); if (hi < a.lo && (r.a.beat || r.b.beat)) throw new Error('Das Ende liegt vor dem Anfang.'); return hi < a.lo ? { from: Math.min(a.lo, b.lo), to: Math.max(a.hi, hi) } : { from: a.lo, to: hi };
}
/**
 * Liest alle Übeabschnitte aus dem Text. Trennung durch Komma, Strichpunkt oder neue Zeile; „und“ verbindet benachbarte Teile.
 * @returns {{src:string, from?:number, to?:number, fromAt?:number, toAt?:number, error?:string}[]} from/to: Taktindex, beide einschließlich; fromAt/toAt: Stelle mitten im Takt (siehe stelle.js)
 */
export function parseSections(text, score, rows = null) {
  const o = outline(score, rows); const out = []; const raw = String(text || ''); const read = beats(raw); const mid = read.includes('@'); for (const part of (mid ? read : raw).split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)) {
    const src = mid ? part.replace(/\s*@(\d+)@(\d+)\s*!?/g, (_, n, f) => `, Zählzeit ${n}${{ 3: ' e', 4: ' Triole 2', 6: ' und', 8: ' Triole 3', 9: ' und e' }[f] || ''} `).replace(/^, /, '').replace(/takt/g, 'Takt').trim() : part;
    try {
      const T = tokens(part); const parts = [[]]; for (const x of T) if (x.k === 'and') parts.push([]); else parts[parts.length - 1].push(x); const R = parts.filter((p) => p.length).map(readRange); if (!R.length) throw new Error('Hier fehlt eine Stelle, zum Beispiel „3-13“.');
      R.forEach((r, k) => { const p = R[k - 1]?.b || R[k - 1]?.a; if (p && !r.a.kind && !r.b && KIND[p.kind] && !p.c) r.a.kind = p.kind; const z = R[R.length - 1]; const end = z.b || z.a; if (k < R.length - 1 && end.in && !end.kw && !r.a.in && (r.a.kind || 'bar') === 'bar') { r.a.in = end.in; if (r.b) r.b.in ||= end.in; } });
      const S = []; for (const r of R) { const s = span(r, score, o); const p = S[S.length - 1]; if (p && !partial(p) && !partial(s) && s.from <= p.to + 1 && s.to >= p.from - 1) { p.from = Math.min(p.from, s.from); p.to = Math.max(p.to, s.to); } else S.push(s); } for (const s of S) if (!out.some((x) => sameSpan(x, s))) out.push({ src, ...s });
    } catch (e) { out.push({ src, error: e.message }); }
  } return out;
}
