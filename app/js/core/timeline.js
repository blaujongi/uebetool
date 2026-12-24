// Eine gemeinsame Zeitachse für Wiedergabe, Rhythmus, Metronom, Anzeige und Bewertung.
import { eventTicks, measureTicks, soundingMidi, contexts, PPQ } from './model.js';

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
 * @returns {{bars, notes, len}} notes: Einsätze mit ids, on, dur (Ticks, Haltebögen verbunden), midis (klingend), durs, art, accent
 */
export function buildTimeline(score, { pi = 0, voices = null, from = 0, to = score.measures.length - 1, repeats = false } = {}) {
  const part = score.parts[pi]; const lens = measureTicks(score); const ctx = contexts(score, part);
  const order = playOrder(score, from, to, repeats);
  const bars = []; let t = 0;
  for (const mi of order) {
    const c = ctx[mi];
    bars.push({ mi, n: score.measures[mi].n, start: t, len: lens[mi], time: c.time, key: c.key, pickup: !!score.measures[mi].pickup });
    t += lens[mi];
  }
  const groups = new Map(); // Einsatzzeit → Gruppe (Akkorde über Stimmen hinweg)
  const nv = Math.max(...part.m.map((m) => m.v.length));
  for (let vi = 0; vi < nv; vi++) {
    let open = []; let slur = 0; let grace = [];
    bars.forEach((bar, bi) => {
      const v = part.m[bar.mi].v[vi]; let pos = bar.start;
      if (!v || (voices && !voices.includes(vi))) { open = []; return; }
      for (const ev of v.ev) {
        const d = Math.round(eventTicks(ev, bar.len));
        if (ev.gr) { if (ev.k === 'n') grace.push(ev); continue; }
        if (ev.k !== 'n' || !ev.p.length) { open = []; pos += d; grace = []; continue; }
        if (ev.sl) slur += ev.sl;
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
            g.ids.push(ev.id); g.ev0 ||= ev; g.toNext = willSlur; g.fromPrev = slur > 0 && !ev.sl;
            const a = articulation(ev, willSlur); if (g.art === 'plain') g.art = a;
            g.accent ||= (ev.art || []).some((x) => x === 'accent' || x === 'marcato');
            if (grace.length) g.grace.push(...grace.map((e) => ({ id: e.id, midi: soundingMidi(e.p[0], part, e) })));
            g.perc ||= !!ev.x;
          }
          g.midis.push(midi); g.durs.push(d); g.written.push(p); g.dur = Math.max(g.dur, d);
          if (ev.tie) nextOpen.push({ g, k: g.midis.length - 1, midi, end: pos + d });
        }
        slur = Math.max(0, slur - (ev.se || 0)); grace = [];
        open = nextOpen; pos += d;
      }
    });
  }
  const notes = [...groups.values()].sort((a, b) => a.on - b.on);
  notes.forEach((n, i) => { n.i = i; delete n.ev0; });
  return { bars, notes, len: t };
}

/** Grundpuls: Vielfaches einer Viertel. mode 'auto' | 'q' | 'h' (Alla breve) */
export function pulse(time, mode = 'auto') {
  const beat = (PPQ * 4) / time.bt;
  if (mode === 'h' && canAllaBreve(time)) return { ticks: PPQ * 2, name: 'Halbe', q: 2 };
  if (mode === 'q' && time.bt !== 8) return { ticks: PPQ, name: 'Viertel', q: 1 };
  if (time.bt >= 8 && time.b % 3 === 0 && time.b > 3) return { ticks: beat * 3, name: time.bt === 8 ? 'punktierte Viertel' : 'punktierte Achtel', q: (beat * 3) / PPQ };
  if (time.bt === 2) return { ticks: PPQ * 2, name: 'Halbe', q: 2 };
  if (time.bt === 4) return { ticks: PPQ, name: 'Viertel', q: 1 };
  return { ticks: beat, name: time.bt === 8 ? 'Achtel' : time.bt === 16 ? 'Sechzehntel' : 'Schlag', q: beat / PPQ };
}
export const canAllaBreve = (time) => (time.bt === 4 && time.b % 2 === 0) || time.bt === 2;
export const canAccent13 = (time, mode) => {
  const n = ((PPQ * 4 * time.b) / time.bt) / pulse(time, mode).ticks;
  return n === 4;
};
/** Metronomschläge einer Taktfolge. accent: 'one' | '13' | 'equal' */
export function clicks(bars, mode = 'auto', accent = 'one') {
  const out = [];
  bars.forEach((bar, bi) => {
    const p = pulse(bar.time, mode); const full = (PPQ * 4 * bar.time.b) / bar.time.bt;
    // Beim Auftakt zählt der Puls vom Taktende rückwärts.
    const off = bar.pickup && bar.len < full ? full - bar.len : 0;
    for (let k = 0; k * p.ticks < off + bar.len - 1; k++) {
      const at = k * p.ticks - off; if (at < 0) continue;
      const strong = accent === 'equal' ? false : k === 0 || (accent === '13' && canAccent13(bar.time, mode) && k === 2);
      out.push({ on: bar.start + at, strong, beat: k, bar: bi });
    }
  });
  return out;
}
