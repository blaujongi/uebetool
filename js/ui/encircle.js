// Takte in den Noten auswählen: Rechteck aufziehen, freihand einkreisen oder antippen. Mit Finger, Stift und Maus.
const NS = 'http://www.w3.org/2000/svg';
const inside = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i]; const [c, d] = P[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) r = !r; } return r; };
/**
 * Welche Takte sind eingekreist? bars: [{ mi, sys, x, w, top, bottom }], P: Umriss, rect: aufgezogenes Rechteck von P[0] nach P[2].
 * Ein Takt zählt, wenn mindestens ein Drittel seiner Breite im Umriss liegt. Liefert { from, to } oder null.
 */
export function barsIn(bars, P, rect = false) {
  const N = 24; const part = bars.map((b) => { let n = 0; for (let i = 0; i < N; i++) { const x = b.x + ((i + 0.5) / N) * b.w; let hit = false; for (let k = 0; k <= 8 && !hit; k++) hit = inside(P, x, b.top + (k / 8) * (b.bottom - b.top)); if (hit) n++; } return n / N; });
  let L = bars.filter((_, i) => part[i] >= 0.33); if (!L.length) { const m = Math.max(...part); if (m > 0) L = [bars[part.indexOf(m)]]; }
  // Unterstrichen statt eingekreist: Es gilt die nächste Notenzeile
  if (!L.length) { const xs = P.map((p) => p[0]); const a = Math.min(...xs); const z = Math.max(...xs); const y = P.reduce((s, p) => s + p[1], 0) / P.length; const far = (b) => Math.max(b.top - y, y - b.bottom, 0); const d = Math.min(...bars.map(far)); const row = bars.filter((b) => far(b) === d); if (d > 60) return null; L = row.filter((b) => Math.min(z, b.x + b.w) - Math.max(a, b.x) > 0.33 * b.w); if (!L.length) return null; }
  // Rechteck über mehrere Zeilen: vom Takt am Anfang bis zum Takt am Ende, wie beim Markieren von Text
  if (rect && new Set(L.map((b) => b.sys)).size > 1) { const [p, q] = P[0][1] <= P[2][1] ? [P[0], P[2]] : [P[2], P[0]]; const s = L.map((b) => b.sys); const near = (sys, x) => bars.filter((b) => b.sys === sys).sort((a, b) => Math.max(a.x - x, x - a.x - a.w, 0) - Math.max(b.x - x, x - b.x - b.w, 0))[0].mi; const a = near(Math.min(...s), p[0]); const z = near(Math.max(...s), q[0]); return { from: Math.min(a, z), to: Math.max(a, z) }; }
  const m = L.map((b) => b.mi); return { from: Math.min(...m), to: Math.max(...m) };
}
/**
 * Wie barsIn, aber auf die Note genau: Es zählt, was im Umriss beginnt. bars[].anchors: [[Tick, x der Notenmitte + 5]], bars[].len.
 * Liefert { from, to, fromAt, toAt } (siehe core/stelle.js) oder null.
 */
export function spotsIn(bars, P, rect = false) {
  const N = 40; const got = []; const rows = new Set(); let one = null;
  for (const b of bars) { let lo = null; let hi = null; for (let i = 0; i <= N; i++) { const x = b.x + (i / N) * b.w; let hit = false; for (let k = 0; k <= 8 && !hit; k++) hit = inside(P, x, b.top + (k / 8) * (b.bottom - b.top)); if (hit) { lo ??= x; hi = x; } } if (lo === null) continue; rows.add(b.sys); if (!one || hi - lo > one.w) one = { b, w: hi - lo }; b.anchors.forEach(([t, x], i) => { if (x >= lo - 5 && x <= hi + 5) got.push({ b, t, i }); }); }
  if (!rows.size) { const r = barsIn(bars, P, rect); if (!r) return null; const xs = P.map((p) => p[0]); return trimTo(bars, r, Math.min(...xs), Math.max(...xs)); }
  // Über mehrere Zeilen: von der Ecke oben bis zur Ecke unten, wie beim Markieren von Text
  if (rect && rows.size > 1) { const r = barsIn(bars, P, true); const [p, q] = P[0][1] <= P[2][1] ? [P[0], P[2]] : [P[2], P[0]]; const top = Math.min(...rows); const low = Math.max(...rows); const L = bars.flatMap((b) => b.anchors.map(([t, x], i) => ({ b, t, i, x }))); const a = L.find((s) => s.b.sys === top && s.x >= p[0] - 5) || null; const z = L.findLast((s) => s.b.sys === low && s.x <= q[0] + 5) || null; return a && z ? pack(a, z) : r; }
  if (!got.length) return { from: one.b.mi, to: one.b.mi }; got.sort((a, b) => a.b.mi - b.b.mi || a.t - b.t); return pack(got[0], got[got.length - 1]);
}
const pack = (a, z) => ({ from: a.b.mi, to: z.b.mi, fromAt: a.i ? a.t : null, toAt: z.i < z.b.anchors.length - 1 ? z.t : null });
const trimTo = (bars, r, lo, hi) => { const A = bars.find((b) => b.mi === r.from); const Z = bars.find((b) => b.mi === r.to); const i = A.anchors.findIndex(([, x]) => x >= lo - 5); const j = Z.anchors.findLastIndex(([, x]) => x <= hi + 5); return i < 0 || j < 0 || (A === Z && i > j) ? r : pack({ b: A, t: A.anchors[i][0], i }, { b: Z, t: Z.anchors[j][0], i: j }); };
/** So nah am Rand der Noten (Bildschirmpixel) beginnt beim Ziehen das Weiterscrollen */
const EDGE = 36;
/** Auswahl einschalten. o: { only(e) optional: nur diese Zeiger wählen aus, alle anderen schieben und blättern wie immer, sheet, scr, res(), shape(e) 'rect' | 'frei' | 'auto', turn(d) blättern statt schieben oder null, on(range, tapped), grab(Punkt) beim Aufsetzen auf einen Griff: Funktion für jede Bewegung oder null, done() danach }. Liefert die Funktion zum Ausschalten. */
export function encircle(o) {
  const { sheet, scr } = o; const fingers = new Map(); let ring = null; let two = null; const edge = { raf: 0, since: 0 }; const old = sheet.style.touchAction; if (!o.only) sheet.style.touchAction = 'none'; const stop = []; let ended = 0; const hold = (e) => { if (ring) e.preventDefault(); }; if (o.only) for (const t of ['touchstart', 'touchmove']) { sheet.addEventListener(t, hold, { passive: false }); stop.push(() => sheet.removeEventListener(t, hold)); } const on = (t, f) => { sheet.addEventListener(t, f, true); stop.push(() => sheet.removeEventListener(t, f, true)); }; const mid = () => [...fingers.values()].reduce((a, y) => a + y, 0) / fingers.size;
  const drop = () => { cancelAnimationFrame(edge.raf); edge.raf = 0; edge.since = 0; ring?.el.remove(); ring = null; }; /** 'auto': gerade gezogen ist ein Rechteck, alles andere ein Umriss */
  const shaped = () => { if (!ring.auto) return; let l = 0; for (let i = 1; i < ring.P.length; i++) l += Math.hypot(ring.P[i][0] - ring.P[i - 1][0], ring.P[i][1] - ring.P[i - 1][1]); const z = ring.P[ring.P.length - 1]; ring.rect = Math.hypot(z[0] - ring.P[0][0], z[1] - ring.P[0][1]) > 0.85 * l; }; const outline = () => { shaped(); const [a] = ring.P; const z = ring.P[ring.P.length - 1]; return ring.rect ? [a, [z[0], a[1]], z, [a[0], z[1]]] : ring.P; };
  const paint = () => ring.grab ? ring.grab({ x: ring.P[ring.P.length - 1][0], y: ring.P[ring.P.length - 1][1] }) : ring.el.setAttribute('d', 'M' + outline().map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z');
  /** Liegt der Finger beim Ziehen am oberen oder unteren Rand, laufen die Noten von selbst weiter und der Umriss wächst mit */
  const follow = (now) => {
    edge.raf = 0; if (!ring) return; const r = scr.getBoundingClientRect(); const [x, y] = ring.last; const low = y - (r.bottom - EDGE); const up = r.top + EDGE - y; const d = low > 0 && y - ring.at[1] > 24 ? low : up > 0 && ring.at[1] - y > 24 ? -up : 0; edge.raf = requestAnimationFrame(follow); const dt = Math.min(50, now - (edge.now || now)); edge.now = now;
    if (!d) { edge.since = 0; return; } edge.since ||= now; const t = o.turn(); if (now - edge.since < (t ? 700 : 200)) return;
    if (t) { t(d > 0 ? 1 : -1); edge.since = now + 300; } else { const was = scr.scrollTop; edge.rest = (edge.rest || 0) + (Math.sign(d) * (60 + Math.min(Math.abs(d), 80) * 4) * dt) / 1000; const whole = Math.trunc(edge.rest); if (!whole) return; edge.rest -= whole; scr.scrollTop = was + whole; if (scr.scrollTop === was) return; }
    const p = o.res().toLocal({ clientX: x, clientY: Math.max(r.top, Math.min(r.bottom, y)) }); ring.P.push([p.x, p.y]); paint();
  };
  on('pointerdown', (e) => {
    if (e.button > 0 || (o.only && !o.only(e))) return; e.stopPropagation(); e.preventDefault(); if (e.pointerType === 'touch') { fingers.set(e.pointerId, e.clientY); if (fingers.size > 1) { drop(); two = { y: mid(), top: scr.scrollTop, d: 0 }; return; } }
    const p = o.res().toLocal(e); const grab = o.grab?.(p) || null; const el = document.createElementNS(NS, 'path'); el.setAttribute('class', 'umkreis'); o.res().svg.append(el); ring = { id: e.pointerId, el, P: [[p.x, p.y]], rect: o.shape(e) === 'rect', auto: o.shape(e) === 'auto', grab, at: [e.clientX, e.clientY], last: [e.clientX, e.clientY], far: 0 }; try { sheet.setPointerCapture(e.pointerId); } catch { /* schon losgelassen */ }
  });
  on('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e.clientY); if (two) { e.stopPropagation(); two.d = two.y - mid(); return; } if (!ring || ring.id !== e.pointerId) return; e.stopPropagation(); e.preventDefault();
    for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = o.res().toLocal(c); ring.P.push([p.x, p.y]); } ring.far = Math.max(ring.far, Math.hypot(e.clientX - ring.at[0], e.clientY - ring.at[1])); ring.last = [e.clientX, e.clientY]; if (ring.far > (ring.grab ? 4 : 8)) { paint(); edge.raf ||= requestAnimationFrame(follow); }
  });
  const end = (e) => {
    fingers.delete(e.pointerId); if (two) { e.stopPropagation(); if (!fingers.size) { const t = o.turn(); if (t && Math.abs(two.d) > 45) t(two.d > 0 ? 1 : -1); two = null; } return; } if (!ring || ring.id !== e.pointerId) return; ended = Date.now(); e.stopPropagation(); const r = ring; const P = outline(); drop(); if (r.grab) { if (r.far > 4) o.done(); return; } if (e.type === 'pointercancel') return;
    if (r.far <= 8) { const b = o.res().barAt(o.res().toLocal(e)); if (b) o.on({ from: b.mi, to: b.mi }, true); return; } const hit = spotsIn([...o.res().bars.values()], P, r.rect); if (hit) o.on(hit, false);
  }; on('pointerup', end); on('pointercancel', end); on('click', (e) => { if (o.only && Date.now() - ended > 500) return; e.stopPropagation(); e.preventDefault(); });
  return () => { drop(); stop.forEach((f) => f()); sheet.style.touchAction = old; };
}
