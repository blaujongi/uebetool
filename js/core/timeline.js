// Eine gemeinsame Zeitachse für Wiedergabe, Rhythmus, Metronom, Anzeige und Bewertung.
import { accentLevels } from './metro.js'; import { choices, groupsOf, groupText, isUneven } from './groups.js'; import { eventTicks, measureTicks, soundingMidi, contexts, openSlurs, PPQ, stepIndex, fromStepIndex, keyAlter } from './model.js'; import { endTick } from './stelle.js'; import { strokes } from './rep.js';

/** Abspielreihenfolge der Takte innerhalb eines Bereichs. */
export function playOrder(score, from = 0, to = score.measures.length - 1, repeats = false) {
  const M = score.measures; const order = [];
  if (!repeats) { for (let i = from; i <= to; i++) order.push(i); return order; }
  const find = (k) => M.findIndex((m, i) => m[k] && i >= from && i <= to);
  let i = from; let start = from; let pass = 1; let jumped = false; let guard = 0;
  const lastVolta = (j) => { let k = j; while (k <= to && M[k].volta && String(M[k].volta) === String(M[j].volta)) k++; return !(k <= to && M[k].volta); };
  while (i <= to && guard++ < 5000) {
    const m = M[i];
    if (m.rs && i !== start) { start = i; pass = 1; }
    if (m.volta && (jumped ? !lastVolta(i) : !m.volta.includes(pass))) { i++; continue; }
    order.push(i);
    if (jumped && m.fine) break;
    if (jumped && m.toCoda && find('coda') > i) { i = find('coda'); continue; }
    if (m.re && !jumped) {
      if (pass < m.re) { pass++; i = start; continue; }
      if (!m.volta) { start = i + 1; pass = 1; }
    }
    if (m.volta && !(M[i + 1]?.volta) && !m.re) { start = i + 1; pass = 1; }
    if (m.jump && !jumped) {
      const t = m.jump === 'dc' ? from : find('segno');
      if (t >= 0) { jumped = true; pass = 99; i = t; continue; }
    }
    i++;
  }
  return order;
}

/** Klanglänge relativ zur notierten Länge, gemeinsam für Player und Trainer. */
export const ART = {
  staccato: { play: 0.5, min: 0.2, max: 0.75, name: 'Staccato' },
  staccatissimo: { play: 0.3, min: 0.1, max: 0.55, name: 'Staccatissimo' },
  marcato: { play: 0.8, min: 0.6, max: 1, name: 'Marcato' },
  portato: { play: 0.75, min: 0.55, max: 1, name: 'Portato' },
  tenuto: { play: 0.98, min: 0.95, max: 1, name: 'Tenuto' },
  legato: { play: 1, min: 0.95, max: 1, name: 'gebunden' },
  plain: { play: 0.92, min: 0.85, max: 1, name: 'ohne Zeichen' },
};
export function articulation(ev, slurred) {
  const a = ev.art || [];
  if (a.includes('staccatissimo')) return 'staccatissimo';
  if (a.includes('staccato') && (a.includes('tenuto') || slurred)) return 'portato';
  if (a.includes('staccato')) return 'staccato';
  if (a.includes('marcato')) return 'marcato';
  if (slurred) return 'legato';
  if (a.includes('tenuto')) return 'tenuto';
  return 'plain';
}

/**
 * fromAt, toAt: Beginn und Ende mitten im Takt (siehe stelle.js); pad: Länge eines Schlags in Ticks, auf ganze Schläge wird mit Stille aufgefüllt, damit der Puls beim Wiederholen gleichmäßig bleibt
 * fill: Angefangene Takte bleiben ganz; was vor dem Anfang und nach dem Ende liegt, sind nur Metronomschläge (Klicks tragen fill)
 * @returns {{bars, notes, len}} notes: Einsätze mit ids, on, dur (Ticks, Haltebögen verbunden), midis (klingend), durs, art, accent
 */
export function buildTimeline(score, { pi = 0, voices = null, from = 0, to = score.measures.length - 1, repeats = false, fromAt = null, toAt = null, pad = 0, fill = false } = {}) {
  const part = score.parts[pi]; const lens = measureTicks(score); const ctx = contexts(score, part); const metre = groupsOf(score, ctx);
  const order = playOrder(score, from, to, repeats);
  const bars = []; let t = 0;
  for (const mi of order) {
    const c = ctx[mi];
    bars.push({ mi, grp: metre[mi]?.g || null, n: score.measures[mi].n, start: t, len: lens[mi], time: c.time, key: c.key, pickup: !!score.measures[mi].pickup });
    t += lens[mi];
  }
  const groups = new Map(); // Einsatzzeit → Gruppe (Akkorde über Stimmen hinweg)
  const nv = Math.max(...part.m.map((m) => m.v.length));
  for (let vi = 0; vi < nv; vi++) {
    let open = []; let slur = 0; let grace = []; const loose = openSlurs(part, vi); const starts = (ev) => (ev.sl || 0) - (loose.get(ev) || 0);
    bars.forEach((bar, bi) => {
      const v = part.m[bar.mi].v[vi]; let pos = bar.start;
      if (!v || (voices && !voices.includes(vi))) { open = []; return; }
      for (const { ev, d, i: again } of v.ev.flatMap((e) => strokes(e, Math.round(eventTicks(e, bar.len))))) {
        if (ev.gr) { if (ev.k === 'n') grace.push(ev); continue; }
        if (ev.k !== 'n' || !ev.p.length) { open = []; pos += d; grace = []; continue; }
        if (!again) slur += starts(ev);
        const willSlur = slur - (ev.se || 0) > 0;
        const nextOpen = [];
        let g = null;
        for (const p of ev.p) {
          const midi = soundingMidi(p, part, ev);
          const held = open.find((o) => o.midi === midi && o.end === pos);
          if (held) {
            held.g.durs[held.k] += d; held.g.dur = Math.max(held.g.dur, ...held.g.durs); held.end = pos + d;
            if (!held.g.ids.includes(ev.id)) held.g.ids.push(ev.id);
            held.g.toNext = willSlur; held.g.art = articulation(held.g.ev0, held.g.fromPrev || willSlur) === 'portato' ? 'portato' : held.g.art;
            if (willSlur && held.g.art === 'plain') held.g.art = 'legato';
            if (ev.tie) nextOpen.push(held);
            continue;
          }
          if (!g) {
            g = groups.get(pos);
            if (!g) {
              g = { on: pos, dur: 0, ids: [], midis: [], durs: [], written: [], bar: bi, mi: bar.mi, art: 'plain', accent: false, grace: [], vs: [] };
              groups.set(pos, g);
            }
            if (!g.vs.includes(vi)) g.vs.push(vi);
            g.ids.push(ev.id); g.ev0 ||= ev; g.toNext = willSlur; g.fromPrev = slur > 0 && !starts(ev);
            const a = articulation(ev, willSlur); if (g.art === 'plain') g.art = a;
            g.accent ||= (ev.art || []).some((x) => x === 'accent' || x === 'marcato');
            if (grace.length) g.grace.push(...grace.map((e) => ({ id: e.id, midi: soundingMidi(e.p[0], part, e) })));
            g.perc ||= !!ev.x; if (ev.orn) g.orn = neighbours(v, ev, p, bar.key, part, ev.orn); if (ev.ferm) g.ferm = true;
          }
          g.midis.push(midi); g.durs.push(d); g.written.push(p); g.dur = Math.max(g.dur, d);
          if (ev.tie) nextOpen.push({ g, k: g.midis.length - 1, midi, end: pos + d });
        }
        slur = Math.max(0, slur - (ev.se || 0)); grace = [];
        open = nextOpen; pos += d;
      }
    });
  }
  const notes = [...groups.values()].sort((a, b) => a.on - b.on); loudness(notes, part, bars, lens);
  notes.forEach((n, i) => { n.i = i; delete n.ev0; });
  return fromAt || toAt !== null ? cut({ bars, notes, len: t }, score, { from, to, fromAt: fromAt || 0, toAt, pad, fill }) : { bars, notes, len: t };
}
/** Zeitachse auf einen Bereich mitten im Takt kürzen. Der erste Takt trägt mit off, wie viel vorn fehlt. */
function cut(tl, score, { from, to, fromAt, toAt, pad, fill }) {
  const { bars } = tl; const a = bars[0]; const z = bars[bars.length - 1]; const lo = a.mi === from && fromAt < a.len ? fromAt : 0; const end = z.mi === to ? z.start + endTick(score, to, toAt) : tl.len; const len = end - lo; if (len <= 0) return tl;
  if (fill) { const notes = tl.notes.filter((n) => n.on >= lo - 2 && n.on < end - 2); notes.forEach((n, i) => { const rest = end - n.on; n.dur = Math.min(n.dur, rest); n.durs = n.durs.map((d) => Math.min(d, rest)); n.i = i; }); if (lo) a.sound = lo; if (end < tl.len - 2) z.mute = end - z.start; return { bars, notes, len: tl.len }; }
  for (const b of [a, z]) b.whole = b.len; z.len = end - z.start; if (lo) { a.off = lo; a.len -= lo; for (const b of bars) if (b !== a) b.start -= lo; }
  const notes = tl.notes.filter((n) => n.on >= lo - 2 && n.on < end - 2); notes.forEach((n, i) => { const rest = end - n.on; n.dur = Math.min(n.dur, rest); n.durs = n.durs.map((d) => Math.min(d, rest)); n.on = Math.max(0, n.on - lo); n.i = i; });
  const more = pad ? (pad - (len % pad)) % pad : 0; const rest = more > 4 && more < pad - 4 ? more : 0; z.len += rest; return { bars, notes, len: len + rest };
}

/** Nebennoten einer Verzierung, klingend: Tonart und Vorzeichen desselben Takts gelten */
function neighbours(v, ev, p, key, part, k) {
  const near = (d) => { const q = fromStepIndex(stepIndex(p) + d); q.a = keyAlter(key, q.s); for (const e of v.ev) { if (e === ev) break; for (const x of e.p || []) if (x.s === q.s && x.o === q.o) q.a = x.a; } return soundingMidi(q, part, ev); }; return { k, up: near(1), lo: near(-1) };
}

export const DYN_LEVEL = { ppp: 0.08, pp: 0.18, p: 0.32, mp: 0.46, mf: 0.6, f: 0.76, ff: 0.9, fff: 1, sf: 0.85, sfz: 0.88, fp: 0.76 };
/** Lautstärke jedes Einsatzes (0 bis 1) aus Dynamikzeichen und Gabeln; ohne Angabe mezzoforte */
function loudness(notes, part, bars, lens) {
  const marks = []; const seen = new Set();
  for (const bar of bars) { let first = 0; for (let mi = 0; mi < bar.mi && !marks.length && !seen.size; mi++) for (const v of part.m[mi].v) for (const e of v.ev) if (e.dyn && !/^(sf|sfz)$/.test(e.dyn)) first = e.dyn === 'fp' ? DYN_LEVEL.p : DYN_LEVEL[e.dyn]; seen.add(bar.mi); if (first) marks.push({ at: 0, l: first });
    for (const v of part.m[bar.mi].v) { let pos = bar.start; for (const e of v.ev) { if (e.dyn && !/^(sf|sfz)$/.test(e.dyn)) marks.push({ at: pos, l: e.dyn === 'fp' ? DYN_LEVEL.p : DYN_LEVEL[e.dyn], hit: e.dyn === 'fp' ? DYN_LEVEL.f : undefined }); if (e.dyn === 'sf' || e.dyn === 'sfz') marks.push({ at: pos, once: DYN_LEVEL[e.dyn] }); if (e.hpe) marks.push({ at: pos, end: true }); if (e.hp) marks.push({ at: pos, hp: e.hp }); pos += Math.round(eventTicks(e, bar.len)); } } }
  void lens; marks.sort((a, b) => a.at - b.at); let level = DYN_LEVEL.mf; const segs = [];
  marks.forEach((m, i) => { if (m.l !== undefined) { level = m.l; segs.push({ at: m.at, a: level, b: level, to: m.at }); } if (m.hp) { const e = marks.slice(i + 1).find((x) => x.at > m.at && (x.l !== undefined || x.end || x.hp)); const to = e ? e.at : m.at + PPQ * 4; const aim = e?.l !== undefined && (e.l - level) * (m.hp === '<' ? 1 : -1) > 0 ? e.l : Math.max(0.1, Math.min(1, level + (m.hp === '<' ? 0.2 : -0.2))); segs.push({ at: m.at, a: level, b: aim, to }); level = aim; } });
  for (const n of notes) { let s = null; for (const x of segs) if (x.at <= n.on) s = x; n.level = s ? (n.on >= s.to ? s.b : s.a + ((s.b - s.a) * (n.on - s.at)) / (s.to - s.at)) : DYN_LEVEL.mf; for (const m of marks) if (Math.abs(m.at - n.on) < 2) { if (m.once) n.level = Math.max(n.level, m.once); if (m.hit) n.level = m.hit; } if (n.accent) n.level = Math.min(1, n.level + 0.12); }
}

/** Namen der Schläge nach ihrer Länge in Vierteln */
export const BEAT_NAME = { 0.25: 'Sechzehntel', 0.5: 'Achtel', 0.75: 'punktierte Achtel', 1: 'Viertel', 1.5: 'punktierte Viertel', 2: 'Halbe', 3: 'punktierte Halbe', 4: 'Ganze', 6: 'punktierte Ganze' };
/** Grundpuls: Vielfaches einer Viertel. mode 'auto' | 'q' (Viertel) | 'h' (Halbe) | 'n' (Nenner der Taktart) | 'd' (drei Nenner) | 'g' (nur Gruppenanfänge, Tempo in Nennern) | 'bar' (ganzer Takt, „in 1“); passt die Wahl nicht zur Taktart, gilt 'auto' */
export function pulse(time, mode = 'auto') {
  const beat = (PPQ * 4) / time.bt; const own = (ticks) => ({ ticks, name: BEAT_NAME[ticks / PPQ] || 'Takte', q: ticks / PPQ });
  if (mode === 'bar') return own(beat * time.b); if (mode === 'n' || (mode === 'g' && isUneven(time))) return own(beat); if (mode === 'd' && time.b % 3 === 0 && time.b > 3) return own(beat * 3);
  if (mode === 'h' && canAllaBreve(time)) return { ticks: PPQ * 2, name: 'Halbe', q: 2 };
  if (mode === 'q' && time.bt <= 4) return { ticks: PPQ, name: 'Viertel', q: 1 };
  if (time.bt >= 8 && time.b % 3 === 0 && time.b > 3) return { ticks: beat * 3, name: time.bt === 8 ? 'punktierte Viertel' : 'punktierte Achtel', q: (beat * 3) / PPQ };
  if (time.bt === 2) return { ticks: PPQ * 2, name: 'Halbe', q: 2 };
  if (time.bt === 4) return { ticks: PPQ, name: 'Viertel', q: 1 };
  return { ticks: beat, name: time.bt === 8 ? 'Achtel' : time.bt === 16 ? 'Sechzehntel' : 'Schlag', q: beat / PPQ };
}
/** Mögliche Schläge einer Taktart, vom kürzesten zum ganzen Takt: [{mode, q, name, n}], n Schläge je Takt */
export function beatChoices(time) {
  const full = (PPQ * 4 * time.b) / time.bt; const out = [];
  for (const mode of time.bt <= 4 ? ['q', 'n', 'd', 'h', 'bar'] : ['n', 'd', 'bar']) { if (mode === 'h' && !canAllaBreve(time)) continue; if (mode === 'd' && (time.b % 3 || time.b <= 3)) continue; const p = pulse(time, mode); const n = full / p.ticks; if (Number.isInteger(n) && !out.some((x) => x.q === p.q)) out.push({ mode, q: p.q, name: p.name, n }); }
  out.sort((a, b) => a.q - b.q); if (isUneven(time)) { const n = out[time.bt === 2 ? 1 : 0]; out.splice(1, 0, { mode: 'g', q: n.q, name: n.name, n: 0 }); } return out;
}
export const canAllaBreve = (time) => (time.bt === 4 && time.b % 2 === 0) || time.bt === 2;
export const canAccent13 = (time, mode) => {
  const n = ((PPQ * 4 * time.b) / time.bt) / pulse(time, mode).ticks;
  return n === 4;
};
/** Unterteilungen eines Schlags: [{ n, name }], n Klicks je Schlag. Das Tempo bleibt auf den Schlag bezogen. */
export function subChoices(time, mode = 'auto') {
  const p = pulse(time, mode); const groups = mode === 'g' && isUneven(time); const q = groups ? p.q * 2 : p.q; const name = (x) => BEAT_NAME[x]?.replace(/^(Viertel|Achtel|Sechzehntel)$/, '$1'); const three = Number.isInteger(Math.log2(q / 1.5)); const out = [{ n: 1, name: groups ? 'Nur Gruppen' : p.name }];
  for (const n of three ? [3, 6] : groups ? [2, 4] : [2, 3, 4]) { const t = n === 3 && !three ? 'Triolen' : name(q / n); if (t) out.push({ n, name: t }); } return out;
}
/** Metronomschläge einer Taktfolge. sub: Klicks je Schlag (subChoices), die zusätzlichen sind leiser und tragen sub. accent: 'one' | '13' | 'equal'; bars[].grp: Gruppen des Taktes, sonst die übliche. level: 3 Taktanfang, 2 Schlag oder Gruppenanfang, 1 Unterteilung */
export function clicks(bars, mode = 'auto', accent = 'one', sub = 1) {
  const out = [];
  bars.forEach((bar, bi) => {
    const { time } = bar; const p = pulse(time, mode); const beat = (PPQ * 4) / time.bt; const full = beat * time.b; const whole = mode === 'bar' || (mode === 'h' && canAllaBreve(time)); const C = whole ? [] : choices(time); const g = C.length ? C.find((x) => groupText(x) === groupText(bar.grp || [])) || (bar.grp?.reduce((a, x) => a + x, 0) === time.b ? bar.grp : C[0]) : null;
    // Beim Auftakt zählt der Puls vom Taktende rückwärts.
    const own = bar.whole ?? bar.len; const off = (bar.pickup && own < full ? full - own : 0) + (bar.off || 0); const end = off + bar.len - 1; const at = [];
    // Nur Gruppenanfänge: gewählt, oder weil der Schlag im zusammengesetzten Takt ohnehin die Gruppe ist (6/8, 9/8)
    const starts = g && (mode === 'g' || (time.bt >= 8 && time.b % 3 === 0 && p.ticks === beat * 3)); if (starts) { let x = 0; for (let i = 0; x * beat < end; i++) { at.push([x * beat, i ? 2 : 3]); x += g[i % g.length]; } }
    else { const lv = g && p.ticks === beat ? accentLevels(g) : null; for (let k = 0; k * p.ticks < end; k++) at.push([k * p.ticks, k ? (lv ? Math.min(2, lv[k] ?? 1) : 2) : 3]); }
    at.forEach(([x, lv], k) => { if (x < off) return; const strong = accent === 'equal' ? false : k === 0 || (accent === '13' && canAccent13(time, mode) && k === 2); out.push({ on: bar.start + x - off, strong, level: strong ? 3 : accent === 'equal' ? 2 : lv === 3 ? 2 : lv, beat: k, bar: bi }); });
    if (sub > 1 && subChoices(time, mode).some((x) => x.n === sub)) { const step = (mode === 'g' && isUneven(time) ? p.ticks * 2 : p.ticks) / sub; for (let i = 0; i * step < end; i++) { const x = i * step; if (x < off || at.some(([y]) => Math.abs(y - x) < 2)) continue; out.push({ on: bar.start + x - off, strong: false, level: 1, beat: at.findLastIndex(([y]) => y < x), bar: bi, sub: true }); } }
  });
  for (const c of out) { const b = bars[c.bar]; const x = c.on - b.start; if ((b.sound && x < b.sound - 2) || (b.mute !== undefined && x >= b.mute - 2)) c.fill = true; }
  return sub > 1 ? out.sort((a, b) => a.on - b.on) : out;
}
