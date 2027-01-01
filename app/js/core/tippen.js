// Tempo aus mitgetippten Schlägen. Nur Rechnen.
const mid = (l) => { const s = [...l].sort((a, b) => a - b); const n = s.length >> 1; return s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; };
export const gaps = (t) => t.slice(1).map((x, i) => x - t[i]);
/** Nimmt einen Tipp (ms) auf und liefert die neue Liste. Nach einer Pause beginnt es von vorn, bei einem neuen Tempo zählt nur noch das neue. */
export function addTap(taps, t) {
  if (!taps.length) return [t]; const g = t - taps[taps.length - 1]; if (g < 150) return taps; // Prellen oder zweiter Finger
  const G = gaps(taps); if (g > 3300 || (G.length > 1 && g > Math.max(1200, 2.6 * mid(G)))) return [t]; const out = [...taps, t].slice(-12);
  if (G.length > 2) { const m = mid(G.slice(0, -1)); const a = G[G.length - 1] / m - 1; const b = g / m - 1; if (Math.abs(a) > 0.15 && Math.abs(b) > 0.15 && a * b > 0) return out.slice(-3); }
  return out;
}
/** Schläge in der Minute, ganze Zahl zwischen 20 und 300, oder null */
export function tapBpm(taps) {
  const n = taps.length; if (n < 2) return null; const c = (n - 1) / 2; const m = taps.reduce((s, x) => s + x, 0) / n; let a = 0; let b = 0; taps.forEach((x, i) => { a += (i - c) * (x - m); b += (i - c) ** 2; });
  return Math.max(20, Math.min(300, Math.round(60000 / (a / b))));
}
