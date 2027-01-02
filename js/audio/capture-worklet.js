// Nimmt Mikrofonblöcke auf der Audiouhr auf und reicht sie direkt an den Auswerte-Worker weiter.
class Capture extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(960); this.n = 0; this.port.onmessage = (e) => { if (e.data.port) this.out = e.data.port; if (e.data.stop) this.end = true; }; }
  process(inp) {
    const x = inp[0]?.[0]; if (x && this.out) for (let i = 0; i < x.length; i++) { if (!this.n) this.t = currentTime + i / sampleRate; this.b[this.n++] = x[i]; if (this.n === this.b.length) { this.out.postMessage({ x: this.b, t: this.t }); this.n = 0; } }
    return !this.end;
  }
}
registerProcessor('capture', Capture);
