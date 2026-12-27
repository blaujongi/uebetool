import { AutoGate, FrameStream, NoteTracker, measure, tidy, yin, frameSize } from './pitch.js';
const KEEP = 30; // Sekunden; die Bewertung hält ältere Ergebnisse selbst fest (RunningGrade)
let S = null; let last = 0; let rec = null; let cfg = {}; let ring = []; // cfg.ring: so viele Sekunden Rohton bereithalten, damit eine Aufnahme auch rückwirkend beginnen kann
function start(c) { cfg = c; S = { fs: new FrameStream(c.sr, c), tr: new NoteTracker(c), lv: -90, pk: 0, live: null, ag: c.auto ? new AutoGate(c.gate) : null }; }
onmessage = ({ data, ports }) => {
  if (data.type === 'config') start(data.cfg);
  if (data.type === 'clear' && S) { S.tr.events = S.tr.cur ? [S.tr.cur] : []; }
  if (data.type === 'rec') { const old = ring.filter((r) => r.t + r.x.length / cfg.sr > data.from && r.t <= data.to); rec = { from: data.from, to: data.to, chunks: old.map((r) => r.x), t: old[0]?.t ?? null }; if (old.length && ring[ring.length - 1].t > data.to) { postMessage({ type: 'rec', chunks: rec.chunks, t: rec.t }); rec = null; } }
  if (ports[0]) ports[0].onmessage = ({ data: { x, t } }) => {
    if (!S) return; const fr = S.fs.push(x, t); for (const f of fr) { if (S.ag) S.tr.gate = S.ag.push(f); S.tr.push(f); S.lv = Math.max(f.db, S.lv - 0.5); S.pk = Math.max(S.pk * 0.97, f.pk); if (f.p) S.live = f.c > 0.75 ? { m: f.m, c: f.c, t: f.t } : null; if (cfg.frames) (S.out ||= []).push([f.t, f.db, f.pk, f.m, f.c]); }
    if (cfg.ring) { ring.push({ x, t }); while (ring[0].t < t - cfg.ring) ring.shift(); }
    if (rec && t + x.length / cfg.sr > rec.from) { rec.t ??= t; rec.chunks.push(x); if (t > rec.to) { postMessage({ type: 'rec', chunks: rec.chunks, t: rec.t }); rec = null; } }
    if (t - last > 0.045 || t < last) { last = t; S.tr.events = S.tr.events.filter((e) => e.off === null || e.off > t - KEEP); const ev = tidy(S.tr.events.map(measure), t); postMessage({ type: 'state', t, ev, lv: S.lv, pk: S.pk, live: S.live, frames: S.out }); S.out = null; }
  };
};
void yin; void frameSize;
