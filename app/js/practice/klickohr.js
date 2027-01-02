// Ohne Kopfhörer hört das Mikrofon den eigenen Klick aus dem Lautsprecher. Hier wird er erkannt, die Verzögerung des Geräts daraus gelesen und der Klick überhört.
const mid = (L) => [...L].sort((a, b) => a - b)[L.length >> 1];
/** Aus dem Vorzählen: Kommt auf mindestens drei Klicks nach stets derselben Zeit ein Einsatz, war das der Klick. clicks: Zeiten, ev: Ereignisse ohne Abzug. → { lat, ton: [Tonhöhen] } oder null */
export function lerne(clicks, ev) {
  if (clicks.length < 3) return null; let best = null; const E = ev.filter((e) => e.off === null || e.off - e.on < 0.4);
  for (const e of E) for (const c of clicks) { const d = e.on - c; if (d < -0.01 || d > 0.5) continue; const hit = clicks.map((t) => E.find((x) => Math.abs(x.on - t - d) < 0.022)).filter(Boolean); if (hit.length < Math.max(3, clicks.length * 0.75)) continue; if (!best || hit.length > best.hit.length || (hit.length === best.hit.length && d < best.d - 0.03)) best = { d, hit }; }
  if (!best) return null; const ton = []; for (const x of best.hit) if (Number.isFinite(x.midi) && !ton.some((m) => Math.abs(m - x.midi) < 0.9)) ton.push(x.midi);
  return { lat: mid(best.hit.map((x) => x.on - clicks.reduce((a, t) => (Math.abs(x.on - t - best.d) < Math.abs(x.on - a - best.d) ? t : a), clicks[0]))), ton };
}
/**
 * Nimmt die Klicks aus den gehörten Ereignissen (Zeiten schon um die Verzögerung berichtigt).
 * soll: [{ on, midis }] zu erwartende Töne in der Nähe; masks sammelt die Zeiten, an denen der Klick einen Ton verdeckt haben kann.
 */
export function ohneKlick(ev, clicks, ton, soll, now) {
  const out = []; const masks = []; let weg = null;
  for (const e of ev) {
    const near = clicks.some((t) => Math.abs(e.on - t) < 0.07); const sig = ton.some((m) => Math.abs(m - e.midi) < 0.9); const len = (e.off ?? now) - e.on; const S = soll.filter((x) => Math.abs(x.on - e.on) < 0.16).flatMap((x) => x.midis); const passt = S.some((m) => Math.abs(m - e.midi) < 0.7);
    if (!passt && near) {
      const okt = S.find((m) => Math.abs(Math.abs(m - e.midi) - 12) < 0.6); // Klick und Ton zusammen täuschen die Oktave vor
      if (okt !== undefined && !sig) { out.push({ ...e, midi: okt, legato: false }); weg = null; continue; }
      if (sig || len < 0.27 || !Number.isFinite(e.midi)) { if (e.off === null && len < 0.27 && !sig) { out.push({ ...e, young: true }); continue; } weg = e; masks.push(e.on); continue; }
    } else if (!passt && sig && len < 0.3) { weg = e; continue; }
    const p = out[out.length - 1];
    if (weg && weg.off !== null && e.on - weg.off < 0.09 && e.on > weg.on) {
      if (p && p.off !== null && weg.on - p.off < 0.06 && Math.abs(p.midi - e.midi) < 0.6 && !soll.some((x) => Math.abs(x.on - weg.on) < 0.1)) { p.off = e.off; weg = null; continue; } // der Ton lief unter dem Klick weiter
      if (soll.some((x) => Math.abs(x.on - weg.on) < 0.1 && x.midis.some((m) => Math.abs(m - e.midi) < 0.7))) { out.push({ ...e, on: weg.on, legato: false }); weg = null; continue; } // der Einsatz lag unter dem Klick
    }
    weg = null; out.push({ ...e });
  }
  return { ev: out, masks };
}
/** Gleichbleibende Verschiebung: Um wie viele Sekunden muss das Gehörte verschoben werden, damit Ton und Einsatz passen? 0, wenn nichts klar dafür spricht */
export function versatz(ev, soll) {
  const N = soll.length; if (N < 6) return 0; const E = ev.filter((e) => Number.isFinite(e.midi)); const rest = (d) => soll.map((x) => { const e = E.find((y) => Math.abs(y.on - x.on - d) < 0.045 && x.midis.some((m) => Math.abs(m - y.midi) < 0.7)); return e ? e.on - x.on : null; }).filter((x) => x !== null);
  let best = { d: 0, L: rest(0) }; const null0 = best.L.length; for (let k = 1; k <= 45; k++) for (const d of k <= 15 ? [k / 100, -k / 100] : [k / 100]) { const L = rest(d); if (L.length > best.L.length) best = { d, L }; }
  return best.L.length >= Math.max(6, N * 0.6) && best.L.length >= null0 + Math.max(3, N * 0.2) ? mid(best.L) : 0;
}
