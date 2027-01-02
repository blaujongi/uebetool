import { A, audio, channel, setVolume, loadHits, loadSound, hit, playNote, prepare, outLatency } from './engine.js';
import { TempoClock } from '../core/tempo.js'; import { clicks, pulse } from '../core/timeline.js'; import { PPQ } from '../core/model.js'; import { ornament } from '../core/course.js';
const AHEAD = 0.2;
/** Verstärkung zur Lautstärkestufe; mezzoforte entspricht 1 */
/** Notierter Tick → gespielter Tick, wenn die Zeitachse einen Tempoverlauf hat */
const at = (s, q) => s.start + (s.tl?.w ? s.tl.w.at(q) : q); const lenOf = (tl) => tl.w?.len ?? tl.len;
const loud = (l = 0.6) => 0.34 + 1.1 * l;
/**
 * Plant alle Klänge auf der Audiouhr. Abschnitte: 'count' (Einzählen) und 'pass' (Durchlauf).
 * o: {tl, profile, mode:'stimme'|'rhythmus'|'metronom', click:{on,kind,accent,pulse}, bpm, ramp:{from,to,sec}|null, loop, countIn, gap (Auswertungspause in Sekunden, danach wird neu eingezählt), between (vor jeder Wiederholung ein Takt Pause mit Klick, ersetzt gap), onSegment, onStop, silent,
 * mix: [{id, profile, oct, gain}] für mehrere Stimmen; die Einsätze tragen dann ch = id}
 */
export class Player {
  constructor(o) { this.o = o; this.segs = []; this.voices = []; this.running = false; }
  async start() {
    const { o } = this; await audio(); await loadHits(); this.set = o.mode !== 'metronom' && !o.mix ? await loadSound(o.profile) : null; if (o.mix) await this.setMix(o.mix, true); /* Rhythmus: alles auf einem mittleren Ton des Instruments. So hört man Länge und Pausen, und der Klick klingt anders */ const M = (o.tl?.notes || []).flatMap((n) => n.midis).sort((a, b) => a - b); this.ton = M[M.length >> 1] ?? 69; if (o.mode === 'rhythmus' && !o.silent && !o.mix && !this.set.perc) await prepare(this.set, [[this.ton, 0.6]]); if (o.mode === 'stimme' && !o.silent) for (const [k, set, up] of this.ch ? [...this.ch].map(([k, c]) => [k, c.set, c.oct * 12]) : [[undefined, this.set, 0]]) await prepare(set, (o.tl?.notes || []).filter((n) => k === undefined || n.ch === k).flatMap((n) => n.midis.map((m) => [m + up, n.level]))); if (this.stopped) return;
    if (A.player !== this && A.player?.running) A.player.stop(); A.player = this; this.running = true; const t0 = A.ctx.currentTime + 0.12; this.clock = new TempoClock(t0, o.ramp ? o.ramp.from : o.bpm); this.until = t0; this.tickEnd = 0; this.pass = 0; this.qi = 0;
    this.timer = setInterval(() => this.fill(), 25); this.fill(); try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* ohne Bildschirmsperre-Schutz weiter */ }
  }
  /** Mischpult: Pegel wirken sofort, neue Klänge und Oktaven ab dem nächsten Ton */
  async setMix(mix, first = false) {
    const n = mix.length; const sets = await Promise.all(mix.map((c) => loadSound(c.profile))); this.ch = new Map(mix.map((c, i) => { const bus = channel(c.id, n > 1 ? -0.55 + (1.1 * i) / (n - 1) : 0); if (first) A.bus[bus].gain.value = 0; return [c.id, { ...c, set: sets[i], bus }]; })); this.levels(mix);
  }
  levels(mix) { const k = Math.min(1, 1.2 / Math.sqrt(mix.length)); for (const c of mix) { const x = this.ch?.get(c.id); if (x) setVolume(x.bus, c.gain * Math.sqrt(k)); } }
  countSeg(at, b = this.o.tl.bars[0]) {
    const full = (PPQ * 4 * b.time.b) / b.time.bt; const two = full / pulse(b.time, this.o.click.pulse).ticks < 2; /* „in 1“: ein Schlag allein gibt kein Tempo vor */ const own = b.whole ?? b.len; const lead = (b.pickup && own < full ? full - own : 0) + (b.off || 0); /* vor einem Auftakt oder einem Beginn mitten im Takt wird bis dorthin weitergezählt */ const len = lead ? full + lead : two ? 2 * full : full;
    const list = clicks([{ start: 0, len: full, time: b.time, grp: b.grp }, ...(len > full ? [{ start: full, len: full, time: b.time, grp: b.grp }] : [])], this.o.click.pulse, this.o.click.accent, this.o.click.sub).filter((c) => c.on < len - 1);
    return { type: 'count', start: at, len, clicks: list, time: b.time };
  }
  nextSeg() {
    const { o } = this; const last = this.segs[this.segs.length - 1]; const at = last ? last.start + last.len : 0; let s;
    const more = last?.type === 'pass' && o.loop && o.between && !this.finish; if (last?.type === 'pass' && o.gap && !more) s = { type: 'pause', start: at, len: Math.round(((this.clock.bpm(this.clock.time(at)) * PPQ) / 60) * o.gap), clicks: [] };
    else if ((!last && o.countIn) || last?.type === 'pause' || more) s = { ...this.countSeg(at), between: more }; else {
      if (last?.type === 'pass' && !o.loop) return null; if (this.finish) return null;
      s = { type: 'pass', start: at, len: lenOf(o.tl), pass: this.pass++, tl: o.tl, clicks: clicks(o.tl.bars, o.click.pulse, o.click.accent, o.click.sub) };
    }
    s.t = this.clock.time(s.start); s.c = 0; s.n = 0; const r = o.onSegment?.(s, this);
    if (r === false) return null;
    if (s.type === 'pass' && s.pass === 0 && o.ramp) this.anstieg(s.t, 0);
    this.segs.push(s); if (this.segs.length > 12) { this.segs.shift(); this.qi--; } return s;
  }
  /** Gleichmäßig schneller: ab Audiozeit t weiter, als wären schon e Sekunden vergangen */
  anstieg(t, e) { const { from, to, sec } = this.o.ramp; this.rampAb = t - e; this.rampE = e; const k = Math.max(0, Math.min(1, e / sec)); this.clock.set(t, to, from + (to - from) * k, sec * (1 - k)); }
  /** Vergangene Zeit und Gesamtzeit des Anstiegs; null ohne Anstieg */
  zeit(t = A.ctx.currentTime - outLatency()) { const R = this.o.ramp; if (!R) return null; const e = this.halt ? this.halt.e : this.rampAb === undefined ? 0 : Math.max(this.rampE, t - this.rampAb); return { e: Math.min(e, R.sec), sec: R.sec }; }
  tempoBei(e) { const { from, to, sec } = this.o.ramp; return from + (to - from) * Math.max(0, Math.min(1, e / sec)); }
  /** Zu einer anderen vergangenen Zeit: Das Tempo von dort gilt sofort, die Musik läuft weiter */
  springe(e) { if (!this.o.ramp || this.rampAb === undefined) return; e = Math.max(0, Math.min(this.o.ramp.sec, e)); if (this.halt) { this.halt.e = e; this.halt.bpm = this.tempoBei(e); return; } this.anstieg(this.until, e); this.retime(); }
  /** Anderes Start- oder Zieltempo: Die vergangene Zeit bleibt, das Tempo passt sich sofort an */
  umspannen(from, to) { const R = this.o.ramp; if (!R) return; const e = this.zeit().e; this.o.ramp = { ...R, from, to }; if (this.halt) { if (this.rampAb !== undefined) this.halt.bpm = this.tempoBei(e); return; } if (this.rampAb === undefined) { this.clock.set(this.until, from); } else this.anstieg(this.until, e); this.retime(); }
  /** Anhalten: Takt, Tempo und vergangene Zeit bleiben gemerkt */
  anhalten() {
    if (!this.running || this.halt) return; const t = A.ctx.currentTime - outLatency(); const L = this.segs[this.segs.length - 1]; const q = this.clock.ticks(t); let bi = -1;
    if (L?.type === 'pass') { const x = q - L.start; const k = L.tl.w ? L.tl.w.inv(x) : x; bi = k <= 0 ? 0 : L.tl.bars.findIndex((b) => k < b.start + b.len); if (bi < 0) bi = L.tl.bars.length - 1; }
    this.halt = { bi, L, bpm: this.clock.bpm(t), e: this.zeit(t)?.e ?? 0 }; this.voices.forEach((v) => v.stop()); this.voices = [];
  }
  /** Weiter am Anfang des angehaltenen Takts, nach einem Takt Vorzählen. e: andere vergangene Zeit (Zeitbalken), das Tempo passt sich an */
  weiter(e = this.halt?.e) {
    const H = this.halt; if (!this.running || !H) return; const { o } = this; const t = A.ctx.currentTime + 0.12; this.halt = null; const R = o.ramp; const lief = this.rampAb !== undefined; const bpm = R && lief ? this.tempoBei(e) : H.bpm; this.clock.set(t, bpm); this.until = t; this.neuAb = t; const at0 = this.clock.ticks(t); this.qi = this.segs.length;
    const b = H.bi > 0 ? { ...H.L.tl.bars[H.bi], pickup: false, off: 0 } : o.tl.bars[0]; const c = { ...this.countSeg(at0, b), t, c: 0, n: 0 }; this.segs.push(c);
    if (H.bi >= 0) { const { tl } = H.L; const ab = tl.bars[H.bi].start; const w = tl.w ? tl.w.at(ab) : ab; const start = at0 + c.len - w; const s = { type: 'pass', start, ab: start + w, len: lenOf(tl), pass: H.L.pass, tl, clicks: clicks(tl.bars, o.click.pulse, o.click.accent, o.click.sub) }; const nach = (l) => { const i = l.findIndex((x) => x.on >= ab - 1); return i < 0 ? l.length : i; }; s.c = nach(s.clicks); s.n = nach(tl.notes); s.t = this.clock.time(s.ab); if (R && lief) this.anstieg(s.t, e); this.segs.push(s); } else if (R && lief) this.anstieg(this.clock.time(at0 + c.len), e);
    this.fill();
  }
  fill() {
    if (!this.running || this.halt) return; const { o, clock } = this; const now = A.ctx.currentTime; const hor = now + AHEAD; if (now - this.until > 0.6) { this.shift(now + 0.1 - this.until); } // nach Hintergrundpause weiterführen
    for (let guard = 0; guard < 8; guard++) {
      let s = this.segs[this.qi]; if (!s) { if (this.segs.length && clock.time(this.segs[this.segs.length - 1].start + this.segs[this.segs.length - 1].len) > hor) break; s = this.nextSeg(); if (!s) { const L = this.segs[this.segs.length - 1]; const e = L ? clock.time(L.start + L.len) : now; if (now > e + 0.15) this.stop(true); break; } }
      for (; s.c < s.clicks.length; s.c++) { const c = s.clicks[s.c]; const t = clock.time(at(s, c.on)); if (t >= hor) break; c.t = t; if (o.click.on || c.fill || (s.type === 'count' && !o.click.visualOnly) || o.mode === 'metronom') this.voices.push(hit(o.click.kind, t, { strong: c.strong, vel: c.level === 1 ? 0.45 : 1 })); }
      if (s.type === 'pass') for (; s.n < s.tl.notes.length; s.n++) {
        const n = s.tl.notes[s.n]; const C = n.ch === undefined ? null : this.ch?.get(n.ch); const set = C?.set || this.set; const up = C ? C.oct * 12 : 0; const bus = C?.bus || 'voice'; const t = clock.time(at(s, n.on)); if (t >= hor) break; if (o.silent || o.mode === 'metronom') continue; 
        if (set?.perc) { this.voices.push(hit('snare', t, { bus: o.mode === 'rhythmus' ? 'rhythm' : 'voice', vel: n.accent ? 1.5 : 1.1 })); continue; }
        if (o.mode === 'rhythmus') { const et = at(s, n.on + n.dur * ({ staccato: 0.5, staccatissimo: 0.3, marcato: 0.8, portato: 0.75, tenuto: 0.95 }[n.art] || 0.9)); const v = playNote(set, this.ton, t, clock.time(et), { vel: n.accent ? 1 : 0.8, level: 0.6, bus: 'rhythm' }); v.tick = et; this.voices.push(v); continue; }
        n.grace.forEach((g, k) => { const gt = t - 0.09 * (n.grace.length - k); this.voices.push(playNote(set, g.midi + up, gt, gt + 0.085, { vel: 0.8 * loud(n.level), level: n.level, bus })); });
        const play = { staccato: 0.5, staccatissimo: 0.3, marcato: 0.8, portato: 0.75, tenuto: 0.98, legato: 1, plain: 0.93 }[n.art];
        if (n.orn && n.midis.length === 1) { const end = clock.time(at(s, n.on + n.durs[0])); for (const [m, a, d] of ornament(n.orn, n.midis[0], (end - t) * (n.ferm ? 1 : Math.max(play, 0.9)), o.trill)) this.voices.push(playNote(set, m + up, t + a, t + a + d + 0.012, { vel: loud(n.level) * 0.85, level: n.level, legato: a > 0 || n.fromPrev, bus })); continue; }
        n.midis.forEach((m, k) => { const et = at(s, n.on + (n.ferm ? n.durs[k] : set?.rel && n.art === 'plain' ? Math.max(n.durs[k] * play, n.durs[k] - PPQ * 0.12) : n.durs[k] * play)); /* Gesang: nur kurz absetzen, auch nach langen Tönen */ const v = playNote(set, m + up, t, clock.time(et) + (n.art === 'legato' ? 0.02 : 0), { vel: (loud(n.level) * 0.9) / Math.sqrt(n.midis.length), level: n.level, legato: n.fromPrev, bus }); v.tick = et; this.voices.push(v); });
      }
      if (s.c >= s.clicks.length && (s.type !== 'pass' || s.n >= s.tl.notes.length)) { if (clock.time(s.start + s.len) < hor) this.qi++; else break; } else break;
    }
    this.until = Math.max(this.until, hor); this.voices = this.voices.filter((v) => v.end + 0.2 > now);
  }
  shift(d) { const s = this.clock.segs[this.clock.segs.length - 1]; const at = this.until; const q = this.clock.ticks(at) / PPQ; const b = this.clock.bpm(at); const left = Math.max(0, s.T - (at - s.t0)); this.clock.segs.push({ t0: at, q0: q, a: 1e-6, b: 1e-6, T: 0 }, { t0: at + d, q0: q, a: b, b: s.b, T: left }); this.until = at + d; }
  /** Geänderter Schlag oder Akzent gilt ab dem nächsten noch nicht geplanten Klick */
  /** Neue Gruppen je Takt, auch im laufenden Durchlauf */
  regroup(bars) { const g = new Map(bars.map((b) => [b.mi, b.grp])); for (const tl of new Set([this.o.tl, ...this.segs.map((s) => s.tl)])) for (const b of tl?.bars || []) if (g.has(b.mi)) b.grp = g.get(b.mi); this.reclick(); }
  reclick() { if (!this.running || this.halt) return; const c = this.o.click; for (const s of this.segs.slice(this.qi)) if (s.type === 'pass') { s.clicks = clicks(s.tl.bars, c.pulse, c.accent, c.sub); const i = s.clicks.findIndex((x) => this.clock.time(at(s, x.on)) >= this.until - 1e-6); s.c = i < 0 ? s.clicks.length : i; } }
  /** Tempo ab dem noch nicht geplanten Zeitpunkt ändern; Position bleibt stetig */
  setTempo(bpm) { this.o.bpm = bpm; this.o.ramp = null; if (!this.running) return; if (this.halt) { this.halt.bpm = bpm; return; } this.clock.set(this.until, bpm); this.retime(); }
  startRamp(from, to, sec) { this.o.ramp = { from, to, sec }; if (!this.running) return; if (this.halt) { this.rampAb = 0; this.halt.e = 0; return; } this.anstieg(this.until, 0); this.retime(); }
  retime() { for (const v of this.voices) if (v.tick !== undefined && this.clock.time(v.tick) > this.until) v.setEnd(this.clock.time(v.tick)); }
  /** Hörbarer Zustand für Anzeige und Mitlaufmarke */
  pos(t = A.ctx.currentTime - outLatency()) {
    if (!this.running || this.halt || t < this.neuAb) return null; const q = this.clock.ticks(t); let s = null; for (const x of this.segs) if ((x.ab ?? x.start) <= q + 1) s = x; if (!s) return { bpm: this.clock.bpm(t), before: true };
    const w = s.type === 'pass' && s.tl.w; const tick = w ? w.inv(q - s.start) : q - s.start; let c = null; for (const x of s.clicks) if (!x.sub && x.on <= tick + 1) c = x; const r = { seg: s, tick, bpm: this.clock.bpm(t) * (w ? w.k(tick) : 1), click: c, since: c ? this.clock.time(q) - this.clock.time(at(s, c.on)) : 9 };
    if (s.type === 'pass') { const bars = s.tl.bars; r.bi = bars.findIndex((b) => tick < b.start + b.len); if (r.bi < 0) r.bi = bars.length - 1; r.bar = bars[r.bi]; } return r;
  }
  stop(done = false) { this.stopped = true; if (!this.running) return; this.running = false; clearInterval(this.timer); this.voices.forEach((v) => v.stop()); this.voices = []; this.lock?.release?.(); this.o.onStop?.(done); }
}
