// Mehrstimmige Sätze: zerlegt die Notenzeilen in einzelne Singstimmen (Sopran, Alt, Tenor, Bass) für Mischpult und Üben.
import { eventTicks, measureTicks, newEvent, soundingMidi } from './model.js'; import { splitTicks } from './musicxml.js'; import { buildTimeline } from './timeline.js';
/** Übliche Bezeichnungen (Soprano I, S., Tenore, Basso, Cantus …) einheitlich deutsch; eigene Namen wie „Männer“ bleiben */
const VOICE = [['sopran', /^(s|sopr?|sopran[oi]?s?|soprane|discant|diskant|cantus|treble)$/i], ['alt', /^(a|alt[oi]?s?|contralto)$/i], ['tenor', /^(t|ten|tenor[ei]?s?)$/i], ['bass', /^(b|bass[oi]?|bassi?|basse|basses)$/i]];
export function voiceName(raw) { const t = String(raw || '').trim(); const x = /^(.*?)[.\s]*(\d|I{1,3})?\.?$/.exec(t); const hit = x && VOICE.find(([, re]) => re.test(x[1])); return hit ? KINDS[hit[0]] + (x[2] ? ` ${/I/i.test(x[2]) ? x[2].length : x[2]}` : '') : t; }
const sounds = (v) => v.ev.some((e) => e.k === 'n' && e.p.length); const GENERIC = /^(voice|vocals?|singstimme|stimme|staff|system|part|piano|klavier|gesang|chor|choir|p\d+)?\s*\d*$/i;
/** Voreingestellte Tonlage je Stimmlage: [tiefster, höchster] Mittelwert der klingenden Töne */
export const KINDS = { sopran: 'Sopran', alt: 'Alt', tenor: 'Tenor', bass: 'Bass' };
/** Begleitung neben Singstimmen, etwa Klavier: eine eigene Spur mit allen Tönen */
const backing = (score, p) => score.parts.length > 1 && p.clefs?.[0]?.s !== 'P' && ((p.staves || 1) > 1 || (p.inst && p.inst !== 'gesang' && score.parts.some((x) => x.inst === 'gesang')));
const stavesOf = (score) => score.parts.flatMap((p, pi) => (p.clefs?.[0]?.s === 'P' || backing(score, p) ? [] : [...Array(p.staves || 1).keys()].map((st) => ({ p, pi, st }))));
/** Anteil der Takte mit Noten, in denen eine Zeile zwei Stimmen (eigene Hälse oder Zweiklänge) enthält */
function split(p, st) {
  let own = 0; let chords = 0; let n = 0; let big = 0;
  for (const m of p.m) { const vs = m.v.filter((v) => v.st === st && sounds(v)); if (!vs.length) continue; n++; if (vs.length > 1) own++; const ev = vs.flatMap((v) => v.ev.filter((e) => e.k === 'n' && !e.gr)); if (vs.length > 1 || ev.filter((e) => e.p.length === 2).length >= ev.length * 0.4) chords++; if (ev.some((e) => e.p.length > 2)) big++; } return n ? { own: own / n, two: chords / n, big: big / n } : { own: 0, two: 0, big: 0 };
}
/** Wirkt das Stück wie ein Chorsatz? Klaviersätze (eine Doppelzeile ohne durchgehend zwei Stimmen je Zeile) zählen nicht. */
export function isChoir(score) {
  const S = stavesOf(score); if (!S.length) return false; if (score.parts.every((p) => p.inst && p.inst !== 'gesang' && p.inst !== 'klavier')) return false; const q = S.map(({ p, st }) => split(p, st)); const piano = score.parts.length === 1 && S.length === 2;
  if (piano || (score.parts.length === 1 && score.parts[0].inst === 'klavier')) return piano && score.parts[0].inst !== 'gesang' ? q.every((x) => x.own >= 0.7 && x.big < 0.1) : lines(score).length > 1; return S.length > 2 || q.some((x) => x.two >= 0.5) || (S.length === 2 && score.parts.every((p) => p.inst === 'gesang'));
}
/** Alle Stimmen eines Satzes: {id, pi, st, k, of, kind, name}. k: 0 = obere, 1 = untere Stimme der Zeile, of: Stimmen in der Zeile */
export function lines(score) {
  const out = []; const S = stavesOf(score); for (const { p, pi, st } of S) { const two = split(p, st).two >= 0.3 && split(p, st).big < 0.5; for (let k = 0; k < (two ? 2 : 1); k++) out.push({ id: `${pi}.${st}.${k}`, pi, st, k, of: two ? 2 : 1 }); }
  for (const l of out) { const same = out.filter((x) => x.pi === l.pi); l.i = same.indexOf(l); l.n = same.length; } const cut = (n) => n.split(/\s*[/+,&]\s*|\s+und\s+/);
  const mean = out.map((l) => mid(score, l)); const named = (l) => { const n = (score.parts[l.pi].name || '').trim(); return GENERIC.test(n) ? '' : n; };
  const type = (l, i) => { const own = cut(named(l)); const n = own.length === l.n ? own[l.i] : named(l); const hit = [['sopran', /^s(opran|oprano)?\b|sopran|discant|cantus/i], ['alt', /^a(lt|lto)?\b|\balt/i], ['tenor', /^t(enor|enore)?\b|tenor/i], ['bass', /^b(ass|asso)?\b|bass|bariton/i]].find(([, re]) => re.test(n)); if (hit) return hit[0]; if (out.length === 4) return Object.keys(KINDS)[i]; if (score.parts[l.pi].clefs?.[l.st]?.s === 'F') return l.of > 1 && !l.k ? 'tenor' : 'bass'; if (score.parts[l.pi].clefs?.[l.st]?.o === -1) return 'tenor'; return l.of > 1 ? (l.k ? 'alt' : 'sopran') : (mean[i] ?? 60) >= 67 ? 'sopran' : (mean[i] ?? 60) >= 59 ? 'alt' : 'tenor'; };
  out.forEach((l, i) => { l.kind = type(l, i); const n = named(l); const own = cut(n); l.name = n && l.n === 1 ? n : own.length === l.n && own[l.i] ? own[l.i] : n && l.of > 1 && l.n === 2 ? `${n} ${l.k ? 'unten' : 'oben'}` : KINDS[l.kind]; l.name = voiceName(l.name); if (mean[i] !== null && (l.kind === 'tenor' || l.kind === 'bass') && mean[i] > (l.kind === 'tenor' ? 66 : 61)) l.oct = -1; });
  // Gleiche Namen durchzählen (Sopran 1, Sopran 2)
  for (const n of new Set(out.map((l) => l.name))) { const same = out.filter((l) => l.name === n); if (same.length > 1) same.forEach((l, i) => { l.name = `${n} ${i + 1}`; }); }
  score.parts.forEach((p, pi) => { if (backing(score, p)) out.push({ id: `${pi}.alle`, pi, whole: true, kind: 'begleitung', inst: p.inst, name: (p.name || '').trim() && !/^(voice|stimme)$/i.test(p.name) ? p.name : 'Klavier' }); }); return out;
}
function mid(score, l) { const p = score.parts[l.pi]; const x = []; for (const m of linePart(score, l).m) for (const e of m.v[0].ev) if (e.k === 'n') for (const q of e.p) x.push(soundingMidi(q, p, e)); x.sort((a, b) => a - b); return x.length ? x[x.length >> 1] : null; }
/** Eine Stimme als eigene, einstimmige Notenzeile. Ereignisnummern bleiben gleich, damit Anzeige und Bewertung sie wiederfinden. */
export function linePart(score, l) {
  const p = score.parts[l.pi]; const lens = measureTicks(score); const key = (q) => soundingMidi(q, p); const one = (e, k) => { if (e.k !== 'n' || e.p.length < 2) return e; const s = [...e.p].sort((a, b) => key(b) - key(a)); const cut = Math.ceil(s.length / 2); return { ...e, p: k ? s.slice(cut) : s.slice(0, cut) }; };
  const m = p.m.map((pm, mi) => {
    const vs = pm.v.filter((v) => v.st === l.st); const keep = { ...pm }; if (l.of === 1) return { ...keep, v: [{ st: 0, ev: join(vs, lens[mi]) }] }; const live = vs.filter(sounds); if (!live.length) return { ...keep, v: [{ st: 0, ev: vs[0]?.ev || [] }] };
    if (live.length === 1) return { ...keep, v: [{ st: 0, ev: live[0].ev.map((e) => one(e, l.k)) }] };
    // Zwei Stimmen: Wo die eigene Stimme nichts notiert hat, gilt die andere mit (gemeinsamer Hals oder Einklang)
    const avg = (v) => { const x = v.ev.filter((e) => e.k === 'n').flatMap((e) => e.p.map(key)); return x.reduce((a, b) => a + b, 0) / x.length; }; const two = live.slice(0, 2).sort((a, b) => (Math.abs(avg(a) - avg(b)) < 0.5 ? 0 : avg(b) - avg(a))); const mine = place(two[l.k], lens[mi]); const other = place(two[1 - l.k], lens[mi]);
    const fill = other.filter((o) => o.e.k === 'n' && !o.e.gr && !mine.some((x) => x.at < o.at + o.d - 1 && x.at + x.d > o.at + 1)).map((o) => ({ ...o, e: one(o.e, l.k) })); const own = mine.map((x) => (other.some((o) => o.at < x.at + x.d - 1 && o.at + o.d > x.at + 1) ? x : { ...x, e: one(x.e, l.k) })); return { ...keep, v: [{ st: 0, ev: line([...own, ...fill]) }] };
  });
  return { ...p, staves: 1, clefs: [p.clefs?.[l.st] || { s: 'G', l: 2 }], m };
}
const place = (v, bar) => { const out = []; let at = 0; for (const e of v.ev) { const d = Math.round(eventTicks(e, bar)); if (!e.hid) out.push({ at, d, e }); at += d; } return out; };
const line = (list) => { const ev = []; let pos = 0; list.sort((a, b) => a.at - b.at || a.d - b.d); for (const x of list) { if (x.at < pos - 1) continue; if (x.at > pos + 1) for (const dur of splitTicks(x.at - pos)) ev.push(newEvent({ k: 'r', dur, hid: true })); ev.push(x.e); pos = x.at + x.d; } return ev; };
/** Zeile mit nur einer Stimme: gelegentliche Teilungen (divisi) bleiben als Zweiklang beisammen */
const join = (vs, bar) => { const live = vs.filter(sounds); if (live.length < 2) return (live[0] || vs[0])?.ev || []; const [a, b] = live.map((v) => place(v, bar)); const out = a.map((x) => { const y = b.find((q) => q.at === x.at && q.d === x.d && q.e.k === 'n' && x.e.k === 'n'); if (y) y.used = true; return y ? { ...x, e: { ...x.e, p: [...x.e.p, ...y.e.p] } } : x; }); return line([...out, ...b.filter((y) => !y.used && y.e.k === 'n' && !a.some((x) => x.e.k === 'n' && x.at < y.at + y.d - 1 && x.at + x.d > y.at + 1))]); };
export const lineTimeline = (score, l, o = {}) => l.whole ? buildTimeline(score, { ...o, pi: l.pi, voices: null }) : buildTimeline({ ...score, parts: score.parts.map((p, i) => (i === l.pi ? linePart(score, l) : p)) }, { ...o, pi: l.pi, voices: null });
/** Gemeinsame Zeitachse aller Stimmen; jeder Einsatz trägt mit ch seine Stimme */
export function mixTimeline(score, list, o = {}) {
  const levels = new Map(); let base = null; const notes = []; for (const l of list) { const t = lineTimeline(score, l, o); base ||= t; const k = l.pi; if (!levels.has(k)) levels.set(k, new Map(buildTimeline(score, { ...o, pi: k }).notes.map((n) => [n.on, n.level]))); for (const n of t.notes) { n.ch = l.id; n.level = levels.get(k).get(n.on) ?? n.level; notes.push(n); } }
  notes.sort((a, b) => a.on - b.on); return { bars: base.bars, len: base.len, notes };
}
/** Kurzform für den Zeilenanfang: Sopran → S, Alt 2 → A 2 */
export const shortVoice = (n) => { const x = /^(Sopran|Alt|Tenor|Bass)( \d)?$/.exec(n); return x ? x[1][0] + (x[2] || '') : n.length > 5 ? n.slice(0, 4) + '.' : n; };
/** Beschriftung am Zeilenanfang: je Notenzeile einer Stimme die Namen der darin notierten Singstimmen; null ohne Chorsatz */
export function staffNames(score, pi) {
  if (!isChoir(score)) return score.parts.length > 1 ? [...Array(score.parts[pi].staves || 1).keys()].map((st) => (st ? [] : [score.parts[pi].name || ''])) : null;
  const L = lines(score).filter((l) => l.pi === pi); return [...Array(score.parts[pi].staves || 1).keys()].map((st) => L.filter((l) => (l.whole ? !st : l.st === st)).map((l) => l.name));
}
/** Alle Zeilen untereinander als eine Partitur für die Anzeige. Die Ereignisse sind dieselben Objekte wie im Stück. */
export function fullScore(score) {
  if (score.parts.length < 2) return score; const at = []; let n = 0; for (const p of score.parts) { at.push(n); n += p.staves || 1; }
  const part = { ...score.parts[0], id: 'partitur', staves: n, names: score.parts.flatMap((_, i) => staffNames(score, i) || []), clefs: score.parts.flatMap((p) => p.clefs.slice(0, p.staves || 1)), m: score.measures.map((_, mi) => { const clef = {}; score.parts.forEach((p, i) => { for (const [st, c] of Object.entries(p.m[mi].clef || {})) clef[+st + at[i]] = c; }); return { key: score.parts[0].m[mi].key, ...(Object.keys(clef).length ? { clef } : {}), v: score.parts.flatMap((p, i) => p.m[mi].v.map((v) => ({ ...v, st: v.st + at[i] }))) }; }) }; return { ...score, parts: [part] };
}
/** Hervorheben, Alleinklang und Weglassen: Pegel einer Stimme von 0 bis 1 */
export const FOCUS = { gleich: 'Alle gleich', vor: 'Hervorheben', nur: 'Nur diese', ohne: 'Weglassen' };
export function mixGain(mix, id) { const c = mix.ch?.[id] || {}; if (c.mute) return 0; const mine = id === mix.me; const f = { gleich: 1, vor: mine ? 1 : 0.55, nur: mine ? 1 : 0, ohne: mine ? 0 : 1 }[mix.how] ?? 1; return ((c.vol ?? 90) / 100) * f; }
