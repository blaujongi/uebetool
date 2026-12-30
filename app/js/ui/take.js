// Mitschnitt beim Üben: nimmt über das Mikrofon auf und lässt sich danach sofort über den Noten anhören
import { h, fill, icon, toast, fmtTime } from './dom.js'; import { A } from '../audio/engine.js'; import { onLevel } from './volume.js'; import { putBlob } from '../store.js'; import { uid } from '../core/model.js';
/** stream: laufendes Mikrofon, sonst wird eines geöffnet; ends: danach schließen */
export async function openTake(stream, ends = false) {
  const own = !stream || ends; const s = stream || await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const rec = new MediaRecorder(s); const parts = []; rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); }; const ready = new Promise((ok, no) => { rec.onstart = ok; rec.onerror = (e) => no(e.error || new Error('Aufnahme nicht möglich')); }); rec.start(1000); await ready; const t0 = A.ctx.currentTime; const bars = []; let last = '';
  const free = () => { if (own) s.getTracks().forEach((t) => t.stop()); };
  return {
    /** Merkt sich, wann welcher Takt erklang */
    mark(p, pos) { if (pos.seg?.type !== 'pass') return; const k = pos.seg.pass + '.' + pos.bi; if (k === last) return; last = k; const w = pos.seg.tl.w; const at = (q) => p.clock.time(pos.seg.start + (w ? w.at(q) : q)) - t0; bars.push({ mi: pos.bar.mi, t: at(pos.bar.start), to: at(pos.bar.start + pos.bar.len), len: pos.bar.len, ...(pos.bar.off ? { off: pos.bar.off } : {}) }); },
    /** lag: gemessene Verzögerung von Ausgabe und Mikrofon */
    async stop(lag = 0) { if (rec.state !== 'inactive') { const end = new Promise((ok) => { rec.onstop = ok; }); rec.stop(); await end; } const secs = A.ctx.currentTime - t0; free(); return parts.length ? { blob: new Blob(parts, { type: rec.mimeType }), secs, at: Date.now(), bars: bars.map((b) => ({ ...b, t: Math.max(0, b.t + lag), to: b.to + lag })) } : null; },
    drop() { try { rec.stop(); } catch { /* schon beendet */ } free(); },
  };
}
/**
 * Leiste zum Anhören. o: { take, show(mi, Anteil) Marke in den Noten, hide(), name, keep(aufnahme), drop(), fertig: andere Knöpfe }
 * Liefert { el, close }
 */
export function takeBar(o) {
  const { take } = o; const url = URL.createObjectURL(take.blob); const au = new Audio(url); au.preservesPitch = true; let raf = 0; let len = take.secs; const now = h('span.small.mut.tzeit'); const line = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Stelle in der Aufnahme', oninput: () => { au.currentTime = (line.value / 1000) * len; tick(); } }); const go = h('button.play.pri', { onclick: () => (au.paused ? play() : au.pause()) });
  const face = () => fill(go, icon(au.paused ? 'play' : 'stop'), au.paused ? 'Anhören' : 'Pause'); const tick = () => { const t = au.currentTime; line.value = Math.round((t / len) * 1000); now.textContent = `${fmtTime(Math.floor(t))} von ${fmtTime(Math.round(len))}`; const b = take.bars.findLast((x) => x.t <= t + 0.02); if (b && t < b.to + 0.3) o.show(b.mi, Math.min(1, (t - b.t) / (b.to - b.t)) * b.len + (b.off || 0)); else o.hide(); };
  const run = () => { cancelAnimationFrame(raf); tick(); if (!au.paused) raf = requestAnimationFrame(run); }; const play = () => au.play().catch((e) => toast('Anhören nicht möglich: ' + e.message, true));
  au.onplay = () => { face(); run(); }; au.onpause = () => { face(); o.hide(); }; au.onended = () => { au.currentTime = 0; tick(); o.hide(); }; const mute = onLevel((v) => { au.volume = (v / 100) ** 2; }); if (take.bars.length) au.currentTime = Math.max(0, take.bars[0].t - 0.3); face(); tick(); o.hide();
  const close = () => { au.pause(); cancelAnimationFrame(raf); mute?.(); o.hide(); URL.revokeObjectURL(url); };
  const keep = async () => { const r = { id: uid('rec'), type: 'blob', title: o.name, blob: await putBlob(take.blob), start: 0, end: null, ...(take.bars.length ? { bars: take.bars.map(({ mi, t }) => ({ mi, t })), barsEnd: take.bars[take.bars.length - 1].to, conf: 'sicher' } : {}) }; close(); o.keep(r); };
  return { close, keep, el: h('div.takebar', { role: 'group', 'aria-label': 'Aufnahme anhören' }, h('div.row.nw', go, h('div.grow', line, now)), h('div.row.zwei', o.fertig || [h('button', { onclick: keep }, 'Behalten'), h('button', { onclick: () => { close(); o.drop(); } }, icon('trash'), 'Verwerfen')])) };
}
