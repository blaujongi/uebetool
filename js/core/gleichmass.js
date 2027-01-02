// Gleichmäßiger Satz für die Übeansicht: je Zeile gleich viele, gleich breite Takte und Noten im Abstand ihrer Dauer.
// Dadurch bewegt sich die Marke beim Spielen überall gleich schnell.
const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
/** Häufigste Taktlänge */
const usual = (items) => { const n = new Map(); for (const it of items) n.set(it.len, (n.get(it.len) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0]; };
/** Breiten einer Zeile, Zeit gleich Weg. Braucht ein dichter Takt mehr, geben die anderen ab. null: passt nicht */
function widths(line, free, cap) {
  const more = (i) => (i ? line[i].more : 0); const room = free - sum(line.map((_, i) => i), more); const total = sum(line, (x) => x.len); const per = room / (total < cap * 0.85 ? cap : total);
  let w = line.map((x) => Math.max(x.len * per, x.need)); let uneven = false;
  if (sum(w, (x) => x) > room + 0.5) {
    if (line.length === 1) w = [room]; else {
      if (sum(line, (x) => x.need) > room) return null;
      const fix = new Set(); for (;;) { const rest = room - sum([...fix], (i) => line[i].need); const t = sum(line.filter((_, i) => !fix.has(i)), (x) => x.len); const q = rest / t; const more1 = line.findIndex((x, i) => !fix.has(i) && x.len * q < x.need); if (more1 < 0) { w = line.map((x, i) => (fix.has(i) ? x.need : x.len * q)); break; } fix.add(more1); }
    }
  }
  const s = w.map((v, i) => v / line[i].len); uneven = Math.max(...s) > Math.min(...s) * 1.35 || w.some((v, i) => v < line[i].want * 0.97); return { w: w.map((v, i) => v + more(i)), uneven };
}
function plan(groups, n, base, free, from) {
  const cap = n * base; const out = []; let split = 0; let uneven = 0;
  const put = (line) => { const q = widths(line, free(line[0].mi, line[0].mi === from), cap); if (!q) { split++; const k = Math.ceil(line.length / 2); put(line.slice(0, k)); put(line.slice(k)); return; } if (q.uneven) uneven++; out.push(line.map((x, i) => ({ ...x, sw: q.w[i] }))); };
  let rows = 0; for (const G of groups) { let line = []; let used = 0; for (const it of G) { if (line.length && used + it.len > cap * 1.08) { put(line); rows++; line = []; used = 0; } const pickup = !line.length && it === G[0] && G.length > 1 && it.len < base * 0.6; line.push(it); if (!pickup) used += it.len; } if (line.length) { put(line); rows++; } }
  return { out, split, uneven, rows };
}
/**
 * Verteilt Takte auf Zeilen. groups: Takte, die zusammenhängen (Teile beginnen neu), je { mi, len, need (Mindestbreite), want (Breite, bei der die kürzesten Noten genug Abstand haben), more (Platz für Zeichen am Taktanfang) };
 * free(mi, erste): nutzbare Zeilenbreite. Jede Zeile ist eine Liste derselben Takte mit Breite sw.
 * Einzelne sehr dichte Takte dürfen ihre Zeile teilen, statt das ganze Stück auseinanderzuziehen.
 */
export function evenLines(groups, free, from = 0) {
  const all = groups.flat(); if (!all.length) return []; const base = usual(all); const most = Math.max(1, Math.min(Math.max(...groups.map((g) => Math.ceil(sum(g, (x) => x.len) / base))), Math.floor(free(all[0].mi, true) / 70)));
  const good = (p, n) => p.split <= p.rows * 0.1 && p.uneven <= p.rows * (n > 2 ? 0.15 : 0.5); let n = most; let p = plan(groups, n, base, free, from); while (n > 1 && !good(p, n)) p = plan(groups, --n, base, free, from);
  // Bei gleicher Zeilenzahl lieber ausgewogen: vier Takte als 2 + 2 statt 3 + 1
  while (n > 1) { const q = plan(groups, n - 1, base, free, from); if (q.out.length > p.out.length || q.split > p.split) break; p = q; n--; }
  return p.out;
}
/**
 * Stellen im Takt nach der Zeit verteilen. at: Anteil am Takt (0 bis 1), before[i]: Mindestabstand davor, after: Platz der letzten Note,
 * width: Weg vom ersten möglichen Notenplatz bis zum Taktstrich, edge: Abstand zum Taktstrich, last: letzter Takt der Zeile, dann endet der Weg am Taktstrich statt bei der nächsten Note. null, wenn es zu eng ist.
 */
export function spread(at, { before, after }, width, edge, last = false) {
  const n = at.length; if (!n) return null; const x0 = Math.max(3, before[0]); const end = width - after - edge; const k = Math.min(last ? width - x0 - 9 : width, at[n - 1] > 0 ? (end - x0) / at[n - 1] : Infinity); const x = [x0];
  for (let i = 1; i < n; i++) x.push(Math.max(x0 + at[i] * k, x[i - 1] + before[i]));
  if (x[n - 1] > end + 0.01) { x[n - 1] = end; for (let i = n - 1; i > 0; i--) x[i - 1] = Math.min(x[i - 1], x[i] - before[i]); if (x[0] < before[0] - 2) return null; }
  return x;
}
