import { A, audio } from './engine.js';
/** Mikrofon mit Auswertung in einem Worker. Zeiten liegen auf der Uhr des AudioContext. */
export class Mic {
  constructor() { this.on = null; }
  static explain(e) {
    if (!window.isSecureContext) return 'Das Mikrofon funktioniert nur über eine https-Adresse.';
    if (e?.name === 'NotAllowedError') return 'Der Zugriff auf das Mikrofon ist nicht erlaubt. Tippe in der Adresszeile auf das Symbol neben der Adresse, dann „Berechtigungen“ und erlaube das Mikrofon.';
    if (e?.name === 'NotFoundError') return 'Kein Mikrofon gefunden.'; if (e?.name === 'NotReadableError') return 'Das Mikrofon wird gerade von einer anderen App benutzt.'; return 'Mikrofon nicht verfügbar: ' + (e?.message || e);
  }
  async open(cfg, deviceId) {
    await audio(); this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) } });
    A.mic = this; const tr = this.stream.getAudioTracks()[0]; this.label = tr.label; this.settings = tr.getSettings?.() || {}; if (!A.worklet) { await A.ctx.audioWorklet.addModule(new URL('./capture-worklet.js', import.meta.url)); A.worklet = true; }
    this.src = A.ctx.createMediaStreamSource(this.stream); this.node = new AudioWorkletNode(A.ctx, 'capture', { numberOfOutputs: 0 }); this.src.connect(this.node); this.worker = new Worker(new URL('./analysis-worker.js', import.meta.url), { type: 'module' });
    const ch = new MessageChannel(); this.node.port.postMessage({ port: ch.port1 }, [ch.port1]); this.worker.postMessage({ type: 'port' }, [ch.port2]); this.config(cfg);
    this.worker.onerror = (e) => console.error('Auswertung', e.message, e.lineno); this.worker.onmessage = ({ data }) => { if (data.type === 'rec') this.recDone?.(data); else { this.state = data; this.on?.(data); } }; tr.onended = () => this.onlost?.(); return this;
  }
  config(cfg) { this.worker.postMessage({ type: 'config', cfg: { sr: A.ctx.sampleRate, ...cfg } }); }
  clear() { this.worker.postMessage({ type: 'clear' }); }
  /** Nimmt den Zeitraum [from, to] der Audiouhr unkomprimiert auf */
  record(from, to) { return new Promise((ok) => { this.recDone = (d) => { const n = d.chunks.reduce((a, c) => a + c.length, 0); const x = new Float32Array(n); let i = 0; for (const c of d.chunks) { x.set(c, i); i += c.length; } ok({ x, t: d.t, sr: A.ctx.sampleRate }); }; this.worker.postMessage({ type: 'rec', from, to }); }); }
  close() { this.on = null; this.node?.port.postMessage({ stop: true }); this.src?.disconnect(); this.stream?.getTracks().forEach((t) => t.stop()); this.worker?.terminate(); }
}
/** Erkennungseinstellungen aus Profil und Mikrofon-Testlauf; fmin richtet sich nach dem tiefsten verlangten Ton */
export function detectConfig(profile, lowest) {
  const c = profile.cal || {}; const low = lowest !== undefined ? lowest - 5 : profile.range[0] - 1;
  return { pitched: profile.pitched !== false, fmin: Math.max(24, Math.min(profile.fmin * 1.6, 440 * 2 ** ((low - 69) / 12))), fmax: profile.fmax, gate: c.gate ?? -56, dip: c.dip ?? profile.dip ?? 5, minC: c.minC ?? 0.8 };
}
