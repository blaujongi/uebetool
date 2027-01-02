import { composerName } from './naming.js';
// Stücke zu Werken zusammenfassen: gleicher Titel gehört zusammen, von Hand lässt sich jedes Stück zuordnen oder herausnehmen (p.werk)
const tidy = (t) => String(t || '').replace(/\s+/g, ' ').trim();
const norm = (t) => tidy(t).toLocaleLowerCase('de').replace(/[.,;:!?„“"'’–—-]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Zwei lange Wörter, ein Buchstabe Unterschied */
function near(p, q) {
  if (Math.min(p.length, q.length) < 5 || /\d/.test(p + q) || Math.abs(p.length - q.length) > 1) return false; let i = 0; while (i < p.length && p[i] === q[i]) i++; const rest = (s, n) => s.slice(i + n); return rest(p, 1) === rest(q, 1) || rest(p, 1) === rest(q, 0) || rest(p, 0) === rest(q, 1) || (p[i] === q[i + 1] && p[i + 1] === q[i] && rest(p, 2) === rest(q, 2));
}
/** Ein einziger vertippter Buchstabe in einem langen Wort („diner“ statt „einer“). Zahlen und kurze Wörter wie A-Dur und G-Dur zählen als Unterschied. */
export function typo(a, b) {
  const x = norm(a).split(' '); const y = norm(b).split(' '); if (norm(a).length < 12 || x.length !== y.length) return false; const d = x.map((w, i) => [w, y[i]]).filter(([p, q]) => p !== q); if (d.length !== 1) return false; const [p, q] = d[0];
  return near(p, q);
}
const titleOf = (p) => tidy(p.score.title) || 'Ohne Titel'; const who = (p) => norm(p.score.composer);
const last = (k) => k.split(' ').pop() || ''; const plain = (w) => w.normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');
/** Derselbe Komponist, nur anders geschrieben? Nachname bis auf einen Buchstaben gleich (Mussorgski, Mussorgsky), Vorname gleich, abgekürzt oder nicht angegeben */
export function sameName(a, b) {
  const x = plain(norm(a)); const y = plain(norm(b)); if (!x || !y || x === y) return true; const [p, q] = [last(x), last(y)]; if (p !== q && !near(p, q)) return false; const f = x.split(' ').slice(0, -1); const g = y.split(' ').slice(0, -1); if (!f.length || !g.length) return true; return f.slice(0, g.length).every((v, i) => v === g[i] || ((v.length === 1 || g[i].length === 1) && v[0] === g[i][0]) || near(v, g[i]));
}
/** Schreibweisen des Komponisten in einem Werk, die empfohlene zuerst: deutsche Umschrift auf -ski vor -sky, sonst die häufigste */
export function spellings(g) { const n = new Map(); for (const p of g.items) { const c = composerName(p.score.composer); if (c) n.set(c, (n.get(c) || 0) + 1); } const ski = (c) => (/sk[iy]$/i.test(c) && /ski$/i.test(c) ? 1 : 0); return [...n].sort((a, b) => ski(b[0]) - ski(a[0]) || b[1] - a[1]).map(([c]) => c); }
const nameless = (p) => /^(ohne titel|neues stück)$/i.test(titleOf(p));
/** Ordnung im Werk: das Ganze zuerst, dann nach der Nummer im Untertitel, dann nach Takten */
const number = (p) => { const s = tidy(p.score.subtitle); if (!s) return -1; const n = /^(?:nr\.?|satz)?\s*(\d+)/i.exec(s); if (n) return +n[1]; const r = /^(I{1,3}|IV|VI{0,3}|IX|XI{0,2}|X)\b[.:)]?\s/.exec(s + ' '); return r ? ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'].indexOf(r[1]) + 1 : 999; };
const bar = (p) => p.score.measures?.[0]?.n || p.score.firstNumber || 1;
/** Liefert [{ key, name, composer, items }], zuletzt benutzte Werke zuerst. p.werk: fehlt = nach Titel, '' = steht für sich, sonst Name des Werks */
export function works(pieces) {
  const G = []; const put = (g, p) => { g.items.push(p); };
  const manual = pieces.filter((p) => p.werk); const auto = pieces.filter((p) => p.werk === undefined || p.werk === null);
  for (const p of auto) { const k = norm(titleOf(p)); const g = nameless(p) ? null : G.find((x) => x.key === k && (!who(p) || !x.who || sameName(x.who, who(p)))); if (g) { put(g, p); g.who ||= who(p); } else G.push({ key: nameless(p) ? 'p:' + p.id : k, who: who(p), items: [p] }); }
  // Kleine Gruppen mit einem Tippfehler im Titel zur größeren legen
  for (const g of [...G].sort((a, b) => a.items.length - b.items.length)) { const t = titleOf(g.items[0]); const o = G.find((x) => x !== g && x.items.length >= g.items.length && typo(t, titleOf(x.items[0])) && (!g.who || !x.who || sameName(g.who, x.who))); if (o) { o.items.push(...g.items); o.who ||= g.who; G.splice(G.indexOf(g), 1); } }
  for (const g of G) { const n = new Map(); g.items.forEach((p) => n.set(titleOf(p), (n.get(titleOf(p)) || 0) + 1)); g.name = [...n].sort((a, b) => b[1] - a[1])[0][0]; }
  for (const p of manual) { const k = norm(p.werk); const g = G.find((x) => norm(x.name) === k); if (g) put(g, p); else G.push({ key: k, who: who(p), name: tidy(p.werk), items: [p], hand: true }); }
  for (const p of pieces) if (p.werk === '') G.push({ key: 'p:' + p.id, who: who(p), name: titleOf(p), items: [p] });
  const seen = new Set(); for (const g of G) { let k = g.key; while (seen.has(k)) k += '+'; seen.add(k); g.key = k; g.composer = spellings(g)[0] || ''; g.updated = Math.max(...g.items.map((p) => p.updated || 0)); g.items.sort((a, b) => number(a) - number(b) || bar(a) - bar(b) || (b.updated || 0) - (a.updated || 0)); g.single = g.items.length === 1 && !g.hand; delete g.who; delete g.hand; }
  return G.sort((a, b) => b.updated - a.updated);
}
/** Name eines Stücks innerhalb seines Werks */
export const partName = (p, g) => tidy(p.score.subtitle) || (norm(titleOf(p)) !== norm(g.name) && !typo(titleOf(p), g.name) ? titleOf(p) : 'Ganzes Stück');
