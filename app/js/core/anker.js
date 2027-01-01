// Gedruckte Taktzahlen an mehreren Stellen eintragen: Jede gilt ab ihrer Stelle, bis die nächste kommt. Davor ändert sich nichts.
import { lineStarts, renumber } from './model.js';
/** P: [{ mi, no }]. Frühere Einträge dazwischen, die dazu nicht passen, fallen weg. */
export function setPrinted(s, P) {
  const M = s.measures; const was = M.map((m) => m.n); const even = (i) => was[i] === was[i - 1] + 1; const L = [...P].sort((a, b) => a.mi - b.mi); const set = new Set(L.map((x) => x.mi)); L.forEach((x, k) => {
    const next = L[k + 1]; if (x.mi) M[x.mi].no = x.no; else { s.firstNumber = x.no; delete M[0].pickup; } let n = x.no;
    for (let i = x.mi + 1; i < (next?.mi ?? M.length); i++) { n++; const no = M[i].no; if (!no || set.has(i)) continue; if (no <= n || even(i) || (next && next.no > x.no && no >= next.no)) delete M[i].no; else if (next) n = no; else break; }
  }); renumber(s);
}
/** Abschnitte, deren Taktzahlen sich geändert haben: [{ s, alt: [von, bis], neu: [von, bis], ort }]; ort = Stelle mit den alten Zahlen oder null */
export function shifted(s, sections, was) {
  const M = s.measures; const find = (n) => { const l = M.flatMap((m, i) => (m.n === n ? [i] : [])); return l.length === 1 ? l[0] : -1; }; return sections.filter((x) => x.id && !x.archiv && M[x.to] && (M[x.from].n !== was[x.from] || M[x.to].n !== was[x.to])).map((x) => { const a = find(was[x.from]); const b = find(was[x.to]); return { s: x, alt: [was[x.from], was[x.to]], neu: [M[x.from].n, M[x.to].n], ort: a >= 0 && b >= a ? { from: a, to: b } : null }; });
}
/** Stellen, an denen auf dem Blatt eine Zahl oder ein Abschnittszeichen steht, nach Seiten: [{ seite, von, bis, zeilen: [{ mi, zeile, mark }] }] */
export function places(s) {
  const M = s.measures; const rows = new Set(lineStarts(s)); const out = []; let z = 0; M.forEach((m, i) => { if (!i || m.page) { out.push({ seite: out.length + 1, von: i, bis: i, zeilen: [] }); z = 0; } const p = out[out.length - 1]; p.bis = i; if (rows.has(i)) p.zeilen.push({ mi: i, zeile: ++z, mark: m.mark || '' }); else if (m.mark) p.zeilen.push({ mi: i, zeile: 0, mark: m.mark }); }); return out;
}
/** „75 = 544, 77 ist 555“: Abschnittszeichen mit ihrer Taktzahl. Liefert { list: [{ mi, no }], wrong: [Text] } */
export function readPairs(s, text) { const list = []; const wrong = []; for (const t of String(text).split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean)) { const m = /^(?:abschnitt|zeichen|ziffer|buchstabe)?\s*([a-z]{1,2}|\d{1,3})\s*(?:=|:|ist|gleich|beginnt mit|hat)\s*(?:takt\s*)?(\d{1,4})$/i.exec(t); const L = m ? s.measures.flatMap((x, i) => (String(x.mark || '').toLowerCase() === m[1].toLowerCase() ? [i] : [])) : []; if (L.length === 1) list.push({ mi: L[0], no: +m[2] }); else wrong.push(m ? (L.length ? `Zeichen ${m[1]} gibt es mehrfach.` : `Zeichen ${m[1]} finde ich nicht.`) : `„${t}“ verstehe ich nicht.`); } return { list, wrong }; }
