// Bewertetes Üben: verbindet Player (Zeitbasis, Klick), Eingabe (Mikrofon/MIDI), Bewertung und Tempoprogramm.
import { A, audio, CLICK_UP } from '../audio/engine.js'; import { Player } from '../audio/player.js'; import { Mic, detectConfig } from '../audio/mic.js'; import { MidiIn } from '../audio/midi.js';
import { expected, grade, RunningGrade, passResult } from './grade.js'; import { gradePoly } from './poly.js'; import { Progress } from './modes.js'; import { unshift } from './befund.js'; import { lerne, ohneKlick, versatz } from './klickohr.js'; import { condense } from './tendenz.js'; import { pulse, clicks } from '../core/timeline.js';

export class Session {
  /** o: {getTimeline, getHash, profile, play: Klang, wenn das Übetool mitspielt, between, rules, program, click, input:'mic'|'midi', latency, ui:{notes, pass, info, tempo, level, stop}} */
  constructor(o) { this.o = o; this.passes = []; this.stats = { ok: 0, bad: 0, unsure: 0, extra: 0, notes: 0 }; this.barErr = new Map(); this.log = []; this.dev = []; }
  /** Länge des Schlags in Vierteln, auf den sich alle Tempi des Programms beziehen */
  get q() { return this.o.program.q || 1; }
  async start() {
    const { o } = this; await audio(); this.tl = o.getTimeline(); if (!this.tl.notes.length) throw new Error('In diesem Bereich stehen keine Noten für die gewählte Stimme.'); this.hash = o.getHash(); this.prog = new Progress(o.program);
    const low = Math.min(...this.tl.notes.flatMap((n) => n.midis));
    if (o.input === 'midi') { this.midi = new MidiIn(); await this.midi.open(); } else { this.mic = new Mic(); await this.mic.open({ ...detectConfig(o.profile, low), auto: true }, o.deviceId); this.mic.onlost = () => { o.ui.info('Das Mikrofon wurde getrennt.'); this.stop(); }; }
    this.began = Date.now(); const sp = o.program.mode === 'speed';
    this.player = new Player({ tl: this.tl, profile: o.play || o.profile, mode: o.play ? 'stimme' : 'bewertet', silent: !o.play, between: !!o.between && sp && !o.gapInSpeed, click: o.click, bpm: this.prog.bpm * this.q, ramp: sp ? { from: o.program.start * this.q, to: o.program.target * this.q, sec: o.program.sec } : null, loop: true, countIn: true, gap: !sp || o.gapInSpeed ? 1.15 : 0, onSegment: (s) => this.segment(s), onStop: () => {} });
    await this.player.start(); this.t0 = A.ctx.currentTime; this.timer = setInterval(() => this.tick(), 50); this.onvis = () => { if (document.hidden) this.hidden = true; }; document.addEventListener('visibilitychange', this.onvis);
  }
  /** Zeit eines Ereignisses → Sollzeit: gemessene Verzögerung (Ausgabe + Eingabe) abziehen */
  get lat() { return this.o.input === 'midi' ? this.o.latencyMidi || 0 : this.o.latency || 0; }
  segment(s) {
    if (s.type !== 'pass') return true;
    // Änderungen an Noten und Bewertung gelten ab hier, also ab dem nächsten vollständigen Durchlauf
    const h = this.o.getHash(); if (h !== this.hash || this.dirty) { const t = this.o.getTimeline(); if (!t.notes.length) return true; this.tl = t; this.player.o.tl = t; s.tl = t; s.len = t.w?.len ?? t.len; if (h !== this.hash) this.prog.resetStreak(); this.hash = h; this.dirty = false; this.o.ui.info('Geänderte Vorgaben gelten ab diesem Durchlauf.'); s.clicks = clicks(t.bars, this.o.click.pulse, this.o.click.accent, this.o.click.sub); }
    if (this.nextRules) { this.rules = this.nextRules; this.nextRules = null; } this.rules ||= structuredClone(this.o.rules);
    this.queue ||= []; this.queue.push({ s, tl: s.tl, rules: structuredClone(this.rules), i: s.pass, state: 'wait', bpm: null, G: new RunningGrade(this.midi ? gradePoly : grade) }); return true;
  }
  /** Regeln ab dem nächsten Durchlauf ändern; Serie beginnt neu */
  setRules(r) { this.nextRules = structuredClone(r); this.prog.resetStreak(); this.o.ui.tempo(this.prog); this.o.ui.info('Neue Bewertungsvorgaben gelten ab dem nächsten Durchlauf. Die Erfolgsserie beginnt neu.'); }
  scoreChanged() { this.dirty = true; if (this.o.getHash() !== this.hash) this.o.ui.info('Notenänderung vorgemerkt. Sie gilt ab dem nächsten Durchlauf, die Erfolgsserie beginnt dann neu.'); }
  setTempo(bpm) { this.prog.bpm = bpm; this.prog.resetStreak(); this.pendTempo = bpm; this.o.ui.tempo(this.prog); if (this.o.program.mode === 'speed') this.player.setTempo(bpm * this.q); }
  restartRamp(from, to, sec) { this.player.startRamp(from * this.q, to * this.q, sec); }
  back() { this.prog.back(); this.pendTempo = this.prog.bpm; this.o.ui.tempo(this.prog); this.o.ui.info(`Eine Stufe zurück: ${this.prog.bpm} BPM. Die Serie beginnt neu.`); }
  events() {
    if (!this.midi && !this.klick && this.o.profile.pitched !== false) this.hoereKlick();
    const L = this.lat; if (this.midi) return this.midi.events.map((e) => ({ ...e, on: e.on - L, off: e.off === null ? null : e.off - L })).sort((a, b) => a.on - b.on);
    const cal = this.o.profile.cal || {}; const clicks = this.player.segs.flatMap((s) => s.clicks.filter((c) => this.o.click.on || c.fill).map((c) => c.t).filter(Boolean));
    const tune = 12 * Math.log2(A.a4 / 440); const perc = this.o.profile.pitched === false;
    // Der Holzblock liegt weit über tiefen Stimmen; dort darf sein Nachklang länger sein, ohne als gespielter Ton zu gelten
    const tones = (this.queue || []).flatMap((p) => p.tl.notes.flatMap((n) => n.midis)); const far = (m) => tones.length > 0 && Number.isFinite(m) && tones.every((t) => Math.abs(t - m) > 7);
    if (this.klick) { const now = A.ctx.currentTime - L; const r = ohneKlick((this.mic.state?.ev || []).map((e) => ({ ...e, midi: e.midi - tune, on: e.on - L, off: e.off === null ? null : e.off - L })), clicks, this.klick.ton.map((m) => m - tune), this.soll(now), now); this.masks = r.masks; return r.ev; }
    return (this.mic.state?.ev || []).map((e) => ({ ...e, midi: e.midi - tune, on: e.on - L, off: e.off === null ? null : e.off - L })).filter((e) => {
      // Klick aus dem Lautsprecher: kurzer Einsatz genau auf einem Metronomschlag
      const near = clicks.some((t) => Math.abs(e.on - t) < 0.045); if (!near || (!perc && e.off !== null && e.off - e.on > (far(e.midi) ? 0.3 : 0.17))) return true;
      if (!perc && e.off === null && A.ctx.currentTime - L - e.on < 0.2) { e.young = true; return true; }
      const leak = cal.leak + (cal.leakUp === CLICK_UP ? 0 : CLICK_UP); if (cal.leak !== undefined) { if (e.db <= leak + 3) return false; if (e.db > leak + 7) return true; } // deutlich lauter als der gemessene Klick: gespielt
      if (perc) e.masked = true; else if (e.off !== null) e.click = true; return true;
    });
  }
  /** Töne, die in den letzten 30 Sekunden zu hören sein sollten, mit Zeiten */
  soll(now) { const { clock } = this.player; return (this.queue || []).flatMap((p) => p.tl.notes.map((n) => ({ on: clock.time(p.s.start + (p.tl.w ? p.tl.w.at(n.on) : n.on)), midis: n.midis }))).filter((x) => x.on > now - 31 && x.on < now + 0.3); }
  /** Beim Vorzählen spielt noch niemand: Was dann regelmäßig ankommt, ist der eigene Klick. Der Abstand ist die Verzögerung des Geräts */
  hoereKlick() {
    const c = this.player.segs.filter((s) => s.type === 'count').flatMap((s) => s.clicks.map((x) => x.t)).filter((t) => t && t < A.ctx.currentTime - 0.35); const k = lerne(c, this.mic.state?.ev || []); if (!k) return; this.klick = k; this.o.latency = k.lat; this.o.gelernt?.({ sec: k.lat, von: 'klick' });
  }
  /** Alles gleichmäßig verschoben: liegt am Gerät, wird einmal je Sitzung abgezogen */
  ausgleich(p, exp, ev, now) {
    if (this.versetzt || this.midi || this.o.profile.pitched === false || now - p.a0 > 28) return; const S = exp.filter((x) => x.on < now - 0.5).slice(0, 24); const d = S.length >= 8 && S.length !== p.sN ? versatz(ev, S) : 0; p.sN = S.length; if (Math.abs(d) < 0.05) return;
    this.versetzt = d; this.o.latency = (this.o.latency || 0) + d; p.G = new RunningGrade(grade); this.o.gelernt?.({ sec: this.o.latency, von: 'spiel', d }); return true;
  }
  tick() {
    if (!this.player.running) return; const { clock } = this.player; const now = A.ctx.currentTime - this.lat - 0.03; const ev = this.events(); const st = this.mic?.state; if (st) this.o.ui.level(st);
    for (const p of this.queue || []) {
      const a = clock.time(p.s.start); const b = clock.time(p.s.start + (p.tl.w?.len ?? p.tl.len)); if (now < a - 0.25 || p.state === 'done') continue;
      if (p.state === 'wait' && now >= a - 0.05) { p.state = 'run'; p.bpm = clock.bpm(a + 0.001) / this.q; this.o.ui.pass({ begin: true, i: p.i, bpm: p.bpm }); }
      if (p.state !== 'run') continue; const beat = pulse(p.tl.bars[0].time, ['q', 'h'].includes(this.o.click.pulse) ? this.o.click.pulse : 'auto').ticks; const exp = expected(p.tl, (q) => clock.time(p.s.start + (p.tl.w ? p.tl.w.at(q) : q)), beat); p.a0 = a; if (this.ausgleich(p, exp, ev, now)) return; const lo = a - 0.25; const hi = b + 0.25; const mine = ev.filter((e) => e.on > lo && e.on < hi && (!e.click || exp.some((x) => Math.abs(x.on - e.on) < 0.13 && x.midis.some((m) => Math.abs(m - e.midi) < 0.7)))); const final = now > b + 0.45;
      const res = p.G.update(exp, mine, p.rules, final ? Infinity : now, this.midi ? undefined : { pitched: this.o.profile.pitched !== false, dur: this.o.profile.pitched !== false && !this.o.profile.decay, masked: this.o.profile.pitched === false, noise: this.noisy, masks: this.masks });
      if (final && a > now - 28) { const cfg = { pitched: this.o.profile.pitched !== false, dur: this.o.profile.pitched !== false && !this.o.profile.decay, masked: this.o.profile.pitched === false, noise: this.noisy, masks: this.masks }; const midi = !!this.midi; p.neu = (r) => (midi ? gradePoly : grade)(exp, mine, r, Infinity, midi ? undefined : cfg); }
      p.last = res; p.exp = exp; this.o.ui.notes(p, res, exp); if (final) this.finish(p, res, exp, a, b);
    }
    this.queue = (this.queue || []).filter((p) => p.state !== 'done');
  }
  finish(p, res, exp, a, b) {
    p.state = 'done'; const on = res.notes.map((n) => n.d.on).filter((x) => x !== undefined).sort((x, y) => x - y); let bias = 0; if (on.length >= 5) { const med = on[on.length >> 1]; const iq = on[Math.floor(on.length * 0.75)] - on[Math.floor(on.length * 0.25)]; bias = Math.abs(med) > 0.04 && iq < 0.06 ? med : 0; }
    // Noch nie gemessene Verzögerung: gleichmäßige Verschiebung gehört zum Gerät und zählt nicht als Fehler
    if (bias && this.o.bias && !this.klick && !this.versetzt) { unshift(res, exp, p.rules, bias); this.o.latency = (this.o.latency || 0) + bias; this.o.bias(bias); this.o.ui.notes(p, res, exp); }
    let c = passResult(res, p.rules); if (this.hidden) { c = { ...c, result: 'unsicher', hidden: true }; this.hidden = false; } this.passes.push({ ...c, bpm: Math.round(p.bpm), at: Date.now() }); for (const k of ['ok', 'bad', 'unsure', 'extra']) this.stats[k] += c[k]; this.stats.notes += c.total; this.tally(p, res, exp, !c.hidden);
    c.bias = bias;
    const moved = this.prog.pass(c.result); void a; void b; if (moved) { this.passes[this.passes.length - 1].moved = true; this.pendTempo = this.prog.bpm; } this.applyTempo(); this.o.ui.pass({ end: true, ...c, moved, prog: this.prog }); if (this.midi) this.midi.events = this.midi.events.filter((e) => e.on > A.ctx.currentTime - 20);
  }
  /** Fehler je Takt, Abweichungen und Einzelheiten eines (Teil-)Durchlaufs festhalten */
  tally(p, res, exp, heard) {
    res.notes.forEach((n, i) => { if (n.state === 'bad') { const m = p.tl.bars[p.tl.notes[i].bar].n; const e = this.barErr.get(m) || { n: 0, why: {} }; e.n++; n.why.forEach((w) => { const k = w.replace(/ \(.*/, '').replace(/:.*/, ''); e.why[k] = (e.why[k] || 0) + 1; }); this.barErr.set(m, e); } }); res.extra.forEach((x) => { const m = p.tl.bars[p.tl.notes[x.i].bar].n; const e = this.barErr.get(m) || { n: 0, why: {} }; e.n++; e.why['zusätzlicher Einsatz'] = (e.why['zusätzlicher Einsatz'] || 0) + 1; this.barErr.set(m, e); });
    // Abweichungen aller sicher erkannten Töne für die Tendenzen
    if (heard) res.notes.forEach((n, i) => { const t = p.tl.notes[i]; if (n.state !== 'unsure' && n.d && this.dev.length < 6000) this.dev.push({ m: exp[i].midi, c: n.d.cents, on: n.d.on, takt: p.tl.bars[t.bar].n, kurz: t.dur < 10080 }); });
    this.lastDetail = { bpm: Math.round(p.bpm), notes: res.notes.map((n, i) => ({ takt: p.tl.bars[p.tl.notes[i].bar].n, ids: exp[i].ids, state: n.state, why: n.why, hint: n.hint, d: n.d, midi: exp[i].midi })) };
  }
  /** Vor dem Ende abgebrochen: Die schon entschiedenen Töne zählen trotzdem. Zu wenig Gehörtes ergibt keine Auswertung. */
  partial() {
    const p = (this.queue || []).find((x) => x.state === 'run' && x.last); if (!p || this.hidden) return false; let n = p.last.notes.length; while (n && (!p.last.notes[n - 1].state || p.last.notes[n - 1].miss)) n--; const notes = p.last.notes.slice(0, n).map((x) => (x.state ? x : { ...x, state: 'unsure' })); const res = { notes, extra: p.last.extra.filter((x) => x.i < n) }; const c = passResult(res, p.rules); if (c.sure < 3) return false;
    for (const k of ['ok', 'bad', 'unsure', 'extra']) this.stats[k] += c[k]; this.stats.notes += c.total; this.tally(p, res, p.exp, true); return true;
  }
  /** Neues Tempo gilt ab dem nächsten Durchlauf bzw. dessen Einzählen */
  applyTempo() { if (this.pendTempo && this.o.program.mode !== 'speed') { this.player.setTempo(this.pendTempo * this.q); this.pendTempo = null; } }
  stop() { clearInterval(this.timer); document.removeEventListener('visibilitychange', this.onvis); this.player?.stop(); this.mic?.close(); this.midi?.close(); this.secs = Math.round((Date.now() - (this.began || Date.now())) / 1000); const partial = !this.passes.length && this.partial(); return { ...this.stats, partial, tend: this.dev.length ? condense(this.dev) : null, secs: this.secs, passes: this.passes, bars: [...this.barErr].map(([takt, e]) => ({ takt, ...e })).sort((x, y) => y.n - x.n) }; }
}
