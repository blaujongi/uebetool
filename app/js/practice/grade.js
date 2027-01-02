// Bewertung: ordnet erkannte Einsätze den Sollnoten zu und beurteilt Tonhöhe, Einsatz und Dauer getrennt.
import { ART } from '../core/timeline.js';
import { PPQ, midiName } from '../core/model.js';

/** Startwerte. Herleitung aus Messungen: docs/TOLERANZEN.md */
export const PRESETS = {
  grosszuegig: { name: 'Großzügig', cents: 60, onset: 140, dur: 40, useDur: false, passQuote: 70 },
  normal: { name: 'Normal', cents: 35, onset: 90, dur: 28, useDur: true, passQuote: 80 },
  streng: { name: 'Streng', cents: 20, onset: 55, dur: 18, useDur: true, passQuote: 90 },
};
/** Werte einer Stufe, wie sie in die Bewertung eines Instruments kommen */
export const stufe = (k) => { const { cents, onset, dur, useDur, passQuote } = PRESETS[k]; return { cents, onset, dur, useDur, passQuote, onsetPct: { grosszuegig: 22, normal: 15, streng: 9 }[k], preset: k }; };
/** Ohne eigene Wahl gilt die nachsichtige Stufe: Ton und Einsatz zählen, die Tonlänge nicht */
export const defaultRules = (k = 'grosszuegig') => ({ v: 4, usePitch: true, useOnset: true, onsetUnit: 'ms', passMode: 'quote', passCount: 8, minSure: 60, ...stufe(k) });

/** Sollnoten mit Zeiten in Sekunden. time: Ticks → Sekunden */
export function expected(tl, time, beatTicks = PPQ) {
  let ring = 0;
  return tl.notes.map((n, i) => {
    // Klingt noch ein früherer Ton oder ein Akkord, ist eine einzelne Tonhöhe über das Mikrofon nicht sicher messbar
    const multi = n.midis.length > 1 || ring > n.on + 10 || (tl.notes[i + 1] && tl.notes[i + 1].on < n.on + n.dur - 10); ring = Math.max(ring, n.on + n.dur);
    const on = time(n.on); const end = time(n.on + n.dur); const nx = tl.notes[i + 1]; const beat = time(n.on + beatTicks) - on;
    return { i, multi, on, end, len: end - on, midis: n.midis, midi: n.midis[0], ids: n.ids, mi: n.mi, bar: n.bar, art: n.art, beat, nextOn: nx ? time(nx.on) : null, rest: !nx || nx.on > n.on + n.dur + 10, samePrev: i > 0 && tl.notes[i - 1].midis[0] === n.midis[0], legatoIn: n.fromPrev, ...(n.orn ? { orn: [n.orn.up, n.orn.lo] } : {}), ...(n.ferm ? { ferm: true } : {}) };
  });
}
export const onsetTol = (r, beat) => (r.onsetUnit === 'beat' ? (beat * r.onsetPct) / 100 : r.onset / 1000);

/** Reihenfolgetreue Zuordnung (dynamische Programmierung). Liefert je Sollnote den Ereignisindex oder -1. */
export function align(exp, ev, { pitched = true } = {}) {
  const N = exp.length; const M = ev.length; const SKIP_E = 1; const SKIP_V = 0.75; const INF = 1e9;
  const D = Array.from({ length: N + 1 }, () => new Float64Array(M + 1).fill(INF)); const B = Array.from({ length: N + 1 }, () => new Uint8Array(M + 1)); D[0][0] = 0;
  for (let j = 1; j <= M; j++) { D[0][j] = D[0][j - 1] + SKIP_V; B[0][j] = 2; }
  for (let i = 1; i <= N; i++) {
    const e = exp[i - 1]; const win = Math.max(0.22, Math.min(0.9, e.beat * 0.75)); D[i][0] = D[i - 1][0] + SKIP_E; B[i][0] = 1;
    for (let j = 1; j <= M; j++) {
      const v = ev[j - 1]; let best = D[i - 1][j] + SKIP_E; let b = 1; const s = D[i][j - 1] + SKIP_V; if (s < best) { best = s; b = 2; }
      const dt = Math.abs(v.on - e.on);
      if (dt < win) {
        let c = (dt / win) * 0.9; if (pitched && Number.isFinite(v.midi)) { const d = Math.min(...e.midis.map((m) => Math.abs(v.midi - m)), ...(e.orn || []).map((m) => Math.abs(v.midi - m))); c += d < 0.7 ? 0 : d < 1.5 ? 0.35 : 0.5; }
        const m = D[i - 1][j - 1] + c; if (m < best) { best = m; b = 3; }
      }
      D[i][j] = best; B[i][j] = b;
    }
  }
  const map = new Array(N).fill(-1); const used = new Array(M).fill(false); let i = N; let j = M;
  while (i > 0 || j > 0) { const b = i === 0 ? 2 : j === 0 ? 1 : B[i][j]; if (b === 3) { map[i - 1] = j - 1; used[j - 1] = true; i--; j--; } else if (b === 1) i--; else j--; }
  return { map, extra: used.map((u, k) => (u ? -1 : k)).filter((k) => k >= 0) };
}

/**
 * @param {Array} exp Sollnoten, @param {Array} ev Messereignisse (Zeiten bereits um die Latenz berichtigt)
 * @param {number} now aktuelle Zeit; Infinity am Ende des Durchlaufs
 * @param {{pitched, poly, clicks, clickLevel, gate, transposing}} cfg
 * @returns {{notes: Array<{state:null|'ok'|'bad'|'unsure', why:string[], d:object}>, extra: Array}}
 */
export function grade(exp, ev, r, now = Infinity, cfg = {}) {
  const pitched = cfg.pitched !== false && r.usePitch; const { map, extra } = align(exp, ev, { pitched: cfg.pitched !== false && !exp.some((e) => e.multi) });
  const notes = exp.map((e, i) => {
    const tolOn = onsetTol(r, e.beat); const A = ART[e.art] || ART.plain; const v = map[i] >= 0 ? ev[map[i]] : null; const why = []; const hint = []; const d = {}; let pend = false; let bad = false; let unsure = false;
    const win = Math.max(0.22, Math.min(0.9, e.beat * 0.75)); const cfgTail = cfg.tail ?? 0.12;
    if (!v) {
      if (now < e.on + Math.min(win, Math.max(tolOn * 1.5, 0.25)) + cfgTail) return { state: null, why: [], hint: [], d };
      // Klang lief durch: kein neuer Ansatz messbar – das ist eine unsichere Erkennung, keine sichere Auslassung
      const cover = ev.find((x) => x.on < e.on - 0.02 && (x.off === null || x.off > e.on + Math.min(0.08, e.len * 0.5)));
      if (cover && cfg.pitched !== false && Number.isFinite(cover.midi) && Math.abs(cover.midi - e.midi) < 0.7) return { state: 'unsure', why: [], hint: ['Ton klingt, aber kein eigener Ansatz erkennbar. Deutlicher anstoßen oder Test wiederholen.'], d };
      const near = ev.some((x) => x.on < e.end && (x.off === null || x.off > e.on - e.len));
      if ((cover || near) && cfg.pitched !== false && e.len < 10 / hz(e.midi) + 0.03) return { state: 'unsure', short: true, why: [], hint: [`${midiName(e.midi)} ist hier zu kurz, um den Tonwechsel sicher zu trennen`], d };
      if (cfg.masks?.some((t) => Math.abs(t - e.on) < 0.15)) return { state: 'unsure', why: [], hint: ['Der Klick aus dem Lautsprecher hat diesen Ton überdeckt. Mit Kopfhörern hört das Übetool genauer.'], d, miss: true };
      if (cfg.noise) return { state: 'unsure', why: [], hint: ['Umgebung zu laut für eine sichere Aussage'], d };
      return { state: 'bad', why: ['ausgelassen'], hint: [], d, miss: true };
    }
    d.ev = map[i]; if (v.young) return { state: null, why, hint, d };
    if (cfg.masked && v.masked) { unsure = true; hint.push('Metronomklick überdeckt den Einsatz. Kopfhörer oder sichtbaren Puls nutzen.'); }
    if (r.useOnset) { d.on = v.on - e.on; const u = v.legato ? Math.min(0.03, 1.5 / hz(e.midi)) : 0.012; if (Math.abs(d.on) > tolOn + u) { bad = true; why.push(d.on > 0 ? 'zu spät' : 'zu früh'); } }
    if (pitched && e.multi) { unsure = true; hint.push('Mehrstimmige Stelle: über das Mikrofon wird nur der Einsatz geprüft. Für die Töne ein MIDI-Klavier verbinden.'); } else if (pitched) {
      if (e.orn && e.orn.some((m) => Math.abs(v.midi - m) < 0.8)) return { state: bad ? 'bad' : 'ok', why, hint, d }; // Verzierung: auch die Nebennote ist richtig
      const enough = v.n >= 3 && v.c >= 0.8 && v.spread < 45;
      if (!enough) { const over = v.off !== null || now > e.end; if (!over && now < e.on + Math.max(0.35, 6 / hz(e.midi))) pend = true; else { unsure = true; const need = 5 / hz(e.midi) + 0.05; hint.push(e.len < need ? `Ton zu kurz, um ${midiName(e.midi)} sicher zu messen` : v.spread >= 45 ? 'Tonhöhe schwankt zu stark' : 'Tonhöhe nicht klar erkennbar. Näher ans Mikrofon oder lauter spielen.'); } } else {
        const near = e.midis.reduce((a, m) => (Math.abs(v.midi - m) < Math.abs(v.midi - a) ? m : a), e.midis[0]); d.cents = (v.midi - near) * 100; d.midi = v.midi; const a = Math.abs(d.cents);
        if (a > r.cents + Math.min(12, v.spread * 0.3)) {
          if (a < 100 && e.len < 10 / hz(e.midi) + 0.03) { unsure = true; hint.push(`${midiName(e.midi)} ist hier zu kurz für eine genaue Tonhöhenmessung`); } else if (Math.abs(a - 1200) < 60 && v.c < 0.93) { unsure = true; hint.push('Oktavlage nicht sicher erkannt'); } else { bad = true; why.push(a >= 70 ? (Math.abs(a - 1200) < 60 ? (d.cents > 0 ? 'Oktave zu hoch' : 'Oktave zu tief') : `falscher Ton (${midiName(v.midi)} klingend)`) : d.cents > 0 ? 'zu hoch' : 'zu tief'); }
        } else if (v.off === null && now < e.on + Math.min(0.18, e.len * 0.6)) pend = true;
      }
    }
    if (r.useDur && cfg.dur !== false && !e.multi && !e.orn && !e.ferm) {
      const T = r.dur / 100; const lo = e.len * (A.min - T); const hi = e.len * (A.max + T);
      const slack = 0.03;
      if (v.off === null) { const held = now - v.on; if (held > hi + slack + 0.04 && e.rest) { bad = true; why.push('zu lang'); d.len = held / e.len; } else pend = true; } else {
        const len = v.off - v.on; d.len = len / e.len;
        if (len < lo - slack) { bad = true; why.push('zu kurz'); } else if (len > hi + slack) { if (e.rest || A.max < 0.9) { bad = true; why.push('zu lang'); } }
      }
    }
    return { state: bad ? 'bad' : pend ? null : unsure ? 'unsure' : 'ok', why, hint, d };
  });
  notes.forEach((n, i) => { if (n.state === 'bad' && notes[i - 1]?.short && n.why.every((w) => /früh|spät|lang|kurz/.test(w)) && ev[n.d.ev]?.legato) { n.state = 'unsure'; n.why = []; n.hint = ['Tonwechsel davor nicht sicher getrennt']; } });
  const ex = extra.map((k) => ev[k]).filter((v) => now > v.on + 0.35 && !v.masked && !exp.some((e) => e.orn && v.on > e.on - 0.06 && v.on < e.end) && (cfg.pitched === false || (solid(v) && !resumed(v, ev, exp)))).map((v) => ({ on: v.on, midi: v.midi, i: nearest(exp, v.on) }));
  return { notes, extra: ex };
}
/** Derselbe Ton läuft nach einer winzigen Lücke weiter, etwa weil ein Metronomklick ihn kurz überdeckt: kein neuer Einsatz */
const resumed = (v, ev, exp) => v.n !== undefined && ev.some((x) => x !== v && x.on < v.on && x.off !== null && v.on - x.off < 0.07 && Math.abs(x.midi - v.midi) < 0.6) && exp.some((e) => v.on > e.on + 0.05 && v.on < e.end - 0.05 && Math.abs(e.midi - v.midi) < 0.6);
/** Nur deutlich hörbare Töne zählen als zusätzlicher Einsatz, nicht Atem-, Klappen- oder Ventilgeräusche */
const solid = (v) => v.n === undefined || (v.n >= 4 && v.c >= 0.8 && Number.isFinite(v.midi));
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const nearest = (exp, t) => { let b = 0; exp.forEach((e, i) => { if (Math.abs(e.on - t) < Math.abs(exp[b].on - t)) b = i; }); return b; };

/**
 * Bewertet lange Durchläufe schrittweise. Bereits entschiedene Noten werden festgehalten, danach werden ihre Messereignisse
 * nicht mehr gebraucht. So bleibt eine richtig gespielte Note richtig, auch wenn der Durchlauf mehrere Minuten dauert.
 */
export class RunningGrade {
  constructor(run = grade) { this.run = run; this.from = 0; this.done = []; this.extra = []; this.after = -Infinity; }
  /** exp: alle Sollnoten; ev: Ereignisse mindestens der letzten HOLD Sekunden */
  update(exp, ev, r, now, cfg) {
    const E = exp.slice(this.from); const V = ev.filter((v) => v.on >= this.after); const res = E.length ? this.run(E, V, r, now, cfg) : { notes: [], extra: [] };
    const all = { notes: [...this.done, ...res.notes], extra: [...this.extra, ...res.extra.map((x) => ({ ...x, i: x.i + this.from }))] };
    // Trennstelle: letzte zugeordnete und entschiedene Note, die weit genug zurückliegt; sie selbst bleibt als Anschluss im Fenster
    let k = -1; for (let i = 0; i < E.length && E[i].on < now - RunningGrade.SETTLE; i++) { if (!res.notes[i].state) break; if (res.notes[i].d.ev !== undefined) k = i; }
    let cut = k > 0 ? V[res.notes[k].d.ev].on - 0.001 : null;
    // Lange nichts gehört: Auslassungen ebenfalls festhalten
    if (k <= 0) { let j = 0; while (j < E.length && E[j].on < now - RunningGrade.SETTLE * 2 && res.notes[j].state && (j > 0 || res.notes[j].d.ev === undefined)) j++; if (j > 1 && k < 0) { k = j - 1; cut = (E[k - 1].on + E[k].on) / 2; } }
    if (k > 0) { this.done.push(...res.notes.slice(0, k)); this.extra.push(...res.extra.filter((x) => x.on < cut).map((x) => ({ ...x, i: x.i + this.from }))); this.from += k; this.after = cut; }
    return all;
  }
}
RunningGrade.SETTLE = 5; // Sekunden

/** Ergebnis eines Durchlaufs. Zusätzliche Einsätze zählen im Nenner als falsch. */
export function passResult(res, r) {
  const c = { ok: 0, bad: 0, unsure: 0, extra: res.extra.length, total: res.notes.length };
  for (const n of res.notes) c[n.state || 'unsure']++;
  const sure = c.ok + c.bad; const den = sure + c.extra; c.sure = sure; c.den = den; c.quote = den ? (c.ok / den) * 100 : 0; c.sureQuote = c.total ? (sure / c.total) * 100 : 0;
  if (!c.total || c.sureQuote < r.minSure) c.result = 'unsicher';
  else c.result = (r.passMode === 'count' ? c.ok >= Math.min(r.passCount, c.total) : c.quote >= r.passQuote - 1e-9) ? 'erfolg' : 'fehler';
  return c;
}
