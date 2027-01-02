// Metronom-Taktgeber auf der Audiouhr. Einstellungen in o.st wirken ab dem nächsten Klick, Taktwechsel ab dem nächsten Takt.
import { A, audio, loadHits, hit, click, outLatency } from './engine.js'; import { PPQ } from '../core/model.js'; import { uhr } from '../uebezeit.js'; import { barHits, jumpSteps, tempoAt, isGrouped, STYLES } from '../core/metro.js';
export class Metro {
  /** @param {{parts:()=>object[], st:object, onStop?:Function, onTempo?:Function}} o */
  constructor(o) { this.o = o; this.voices = []; this.segs = []; this.vis = []; }
  async start() {
    await audio(); await loadHits(); if (this.stopped) return; A.player?.stop?.(); A.player = this; this.running = true; this.t = this.t0 = A.ctx.currentTime + 0.12; this.pi = 0; this.rep = 0; this.bars = 0; this.count = !!this.o.st.countIn && !this.o.parts()[0].free; this.bar = null; this.bpm = this.base = this.o.st.bpm; this.si = 0; this.since = 0; this.timer = setInterval(() => this.fill(), 25); uhr.begin(); this.fill();
    try { this.lock = await navigator.wakeLock?.request('screen'); if (!this.running) this.lock?.release(); } catch { /* Bildschirm darf ausgehen */ }
  }
  nextBar() {
    const { st } = this.o; const parts = this.o.parts(); if (this.pi >= parts.length) { this.pi = 0; this.rep = 0; } const part = parts[this.pi]; const counting = this.count; const b = barHits(counting ? { ...part, pat: part.grp.map(isGrouped(part) ? STYLES.teile : STYLES.gruppen), lv: part.lv.map((v) => v || 2) } : part, { poly: counting ? 0 : st.poly }); const g = st.gap;
    const mute = !counting && g?.on && this.bars % (g.play + g.mute) >= g.play; const r = st.ramp; if (!counting && r?.on && r.mode === 'spruenge' && this.bars) { this.since++; if (r.weiter === 'takte' && this.since >= (part.free ? r.jefrei : r.je)) this.jump(1); } if (!counting && r?.on && r.mode === 'takte' && this.bars && this.bars % (part.free ? r.frei || 16 : r.every) === 0) { if (r.to >= st.bpm ? this.bpm < r.to : this.bpm > r.to) this.setBpm(r.to >= st.bpm ? Math.min(r.to, this.bpm + r.step) : Math.max(r.to, this.bpm - r.step)); }
    this.bar = { ...b, part, pi: this.pi, rep: this.rep, n: counting ? 0 : this.bars + 1, mute, counting, t0: this.t }; this.k = 0; this.tick = 0; if (!counting && st.rnd) for (const h of this.bar.hits) if (h.beat) { this.bar.rnd ||= {}; this.bar.rnd[h.beat] ??= Math.random() * 100 < st.rnd; }
    if (counting) this.count = false; else { this.bars++; if (++this.rep >= part.rep) { this.rep = 0; this.pi = (this.pi + 1) % parts.length; } }
  }
  setBpm(v) { v = Math.round(v * 10) / 10; if (v !== this.bpm) { this.bpm = v; this.o.onTempo?.(v); } }
  /** Von der Oberfläche: neues Grundtempo sofort übernehmen */
  tempo(v) { this.bpm = v; const g = this.glide; if (!g) return; if (this.t < g.t1) { g.t0 = this.t; g.b0 = v; } else g.done = true; }
  /** Sprünge: Tempofolge und Wechsel zur Stelle i */
  steps() { const r = this.o.st.ramp; const L = jumpSteps(this.base, r.to, r.up, r.down); this.si = Math.min(this.si, L.length - 1); return L; }
  jumpTo(i, by = false) { const L = this.steps(); this.si = Math.max(0, Math.min(L.length - 1, i)); this.since = by ? -1 : 0; this.setBpm(L[this.si]); }
  jump(d, by) { if (this.si + d < 0 || this.si + d >= this.steps().length) return; this.jumpTo(this.si + d, by); }
  /** Steigerung neu ansetzen: ab dem jetzigen Tempo über die ganze Zeit */
  reglide() { this.glide = null; this.base = this.o.st.bpm; this.si = 0; this.since = 0; }
  /** Zieltempo oder Zeit wurden geändert: Das Ende bleibt auf den Beginn bezogen. Ist es schon vorbei, läuft eine neue Steigerung */
  retarget() { const g = this.glide; if (!g) return; const t1 = g.begin + this.o.st.ramp.sec; if (g.done || this.t >= g.t1 || this.t >= t1) { this.glide = null; return; } Object.assign(g, { t0: this.t, b0: this.bpm, t1 }); }
  fill() {
    if (!this.running) return; uhr.beat(); const { st } = this.o; const now = A.ctx.currentTime; const hor = now + (document.hidden ? 1.6 : 0.2); if (now > this.t + 0.4) { this.t = now + 0.05; } // nach einer Zwangspause ohne Klickhagel weiter
    if (st.timer && now - this.t0 > st.timer * 60) return this.stop(true);
    while (this.t < hor) {
      if (!this.bar) this.nextBar(); const b = this.bar; const r = st.ramp; if (r?.on && r.mode === 'zeit' && !b.counting) { const g = (this.glide ??= { begin: this.t, t0: this.t, b0: this.bpm, t1: this.t + r.sec }); if (!g.done) this.setBpm(this.t >= g.t1 ? r.to : g.b0 + ((r.to - g.b0) * (this.t - g.t0)) / (g.t1 - g.t0)); }
      const parts = this.o.parts(); const q = tempoAt(parts.includes(b.part) ? parts : [b.part], Math.max(0, parts.indexOf(b.part)), this.bpm, b.counting ? 0 : (b.rep + this.tick / b.len) / b.part.rep);
      while (this.k < b.hits.length && b.hits[this.k].on <= this.tick + 0.5) { const h = b.hits[this.k++]; const quiet = b.mute || (h.beat && b.rnd?.[h.beat]); if (st.ton && !quiet && h.lv) this.voices.push(h.poly ? hit('rhythm', this.t, { bus: 'metro', vel: 1.3 }) : click(st.kind, this.t, h.lv)); if (!h.poly && h.lv) this.vis.push({ t: this.t, lv: h.lv, sub: h.k > 0, beat: h.beat, quiet }); }
      const nb = b.beats.find((x) => x.on > this.tick + 0.5)?.on ?? b.len; const next = Math.min(b.hits[this.k]?.on ?? b.len, nb); const dt = ((next - this.tick) * 60) / (q * PPQ); this.segs.push({ t0: this.t, t1: this.t + dt, k0: this.tick, k1: next, bar: b, bpm: this.bpm, q }); this.t += dt; this.tick = next; if (next >= b.len - 0.5) this.bar = null;
    }
    while (this.segs.length > 1 && this.segs[0].t1 < now - 1) this.segs.shift(); this.voices = this.voices.filter((v) => v.end > now);
  }
  /** Hörbarer Zustand: Takt, Schlag, Anteil im Takt und neue Schläge seit dem letzten Aufruf */
  pos() {
    if (!this.running) return null; const t = A.ctx.currentTime - outLatency(); let s = null; for (const x of this.segs) if (x.t0 <= t) s = x; const hits = []; while (this.vis.length && this.vis[0].t <= t) { const v = this.vis.shift(); if (t - v.t < 0.2) hits.push(v); } if (!s) return { before: true, hits };
    const k = s.k0 + (s.k1 - s.k0) * Math.min(1, (t - s.t0) / (s.t1 - s.t0)); let beat = 0; s.bar.beats.forEach((b, i) => { if (b.on <= k + 1) beat = i; }); const B = s.bar.beats[beat]; return { bar: s.bar, x: k / s.bar.len, beat, inBeat: (k - B.on) / B.len, bpm: s.bpm, q: s.q, hits, sec: Math.max(0, t - this.t0) };
  }
  stop(done = false) { this.stopped = true; if (!this.running) return; this.running = false; uhr.end(); clearInterval(this.timer); this.voices.forEach((v) => v.stop()); this.lock?.release?.(); this.o.onStop?.(done); }
}
