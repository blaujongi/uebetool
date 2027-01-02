// Sprünge in der Taktzählung: Nach 531 geht es mit 587 weiter, oder nach 36 wieder mit 25. Ursache ist meist eine falsch gelesene Zahl davor.
import { lineStarts, renumber } from './model.js';
const order = (v) => (/^\d+$/.test(v) ? +v : /^[a-z]$/i.test(v) ? v.toUpperCase().charCodeAt(0) : null);
/** [{ i (erster Takt danach), vor, nach, d, folge (die Abschnittszeichen laufen lückenlos weiter) }] */
export function gaps(s) {
  const M = s.measures; return M.flatMap((m, i) => { if (!i || !m.n || !M[i - 1].n || m.n === M[i - 1].n + 1 || m.n === 1) return []; const a = M.slice(0, i).filter((x) => x.mark).pop()?.mark; const b = M.slice(i).find((x) => x.mark)?.mark; const [x, y] = [a && order(String(a)), b && order(String(b))]; return [{ i, vor: M[i - 1].n, nach: m.n, d: m.n - M[i - 1].n - 1, folge: !!x && !!y && y === x + 1 }]; });
}
/** Die Lücke, in der Takt n fehlt, oder null */
export const gapOf = (s, n) => (s.measures.some((m) => m.n === n) ? null : gaps(s).find((g) => n > g.vor && n < g.nach) || null);
/** Zeilen vor dem Sprung, ab denen die berichtigte Zählung gelten kann, nächste zuerst: [{ i, alt, neu }]. Sie reichen bis zum vorigen Sprung. */
export function backRows(s, g) { const M = s.measures; const lo = gaps(s).filter((x) => x.i < g.i).pop()?.i ?? 0; return lineStarts(s).filter((i) => i >= lo && i < g.i && M[i].n + g.d >= 1).reverse().map((i) => ({ i, alt: M[i].n, neu: M[i].n + g.d })); }
/** Takt a bis vor den Sprung g so zählen, dass es ohne Lücke weitergeht. Noten und Übeabschnitte bleiben an ihrer Stelle. */
export function countBack(s, g, a) { const M = s.measures; M[g.i].no = M[g.i].n; for (let i = a + 1; i < g.i; i++) if (M[i].no) M[i].no += g.d; if (a) M[a].no = M[a].n + g.d; else s.firstNumber = (s.firstNumber ?? 1) + g.d; renumber(s); }
