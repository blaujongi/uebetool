// Griffe zu einem notierten Ton. Ventile und Züge ergeben sich aus der Naturtonreihe, Holzblasinstrumente aus einer Tabelle.
import { brassNote } from '../practice/intonation.js';
const VALVES = [[], [2], [1], [1, 2], [2, 3], [1, 3], [1, 2, 3]];
/** Quartventil: tiefer als drei Ventile reichen und an ihrer Stelle, wo sie unsauber sind */
const FOUR = { 5: [4], 6: [2, 4], 7: [1, 4], 8: [1, 2, 4], 9: [2, 3, 4], 10: [1, 3, 4], 11: [1, 2, 3, 4] };
/*
 * Schreibweise: Tasten der linken Hand | Tasten der rechten Hand, danach Klappen. 1 2 3 = Zeige-, Mittel-, Ringfinger geschlossen, - offen, 0 = Loch halb offen.
 * Grundgriffe nach dem Woodwind Fingering Guide (wfg.woodwind.org), notierte MIDI-Töne in Halbtonschritten ab „from“.
 */
const OBOE = { from: 58, sys: 'Conservatoire-System', list: ['123|123 B C', '123|123 H C', '123|123 C', '123|123 Cis', '123|123', '123|123 Es', '123|12-', '123|12- F', '123|1--', '123|---', '123|--- Gis', '12-|---', '12-|1--', '1--|---', '1--|1--', '023|123 Cis', '023|123', '023|123 Es', '123|12- I', '123|12- F I', '123|1-- I', '123|--- I', '123|--- Gis I', '12-|--- II', '12-|1-- II', '1--|--- II', '1--|1-- II'], keys: { B: 'B-Klappe', H: 'H-Klappe', C: 'C-Klappe', Cis: 'Cis-Klappe', Es: 'Es-Klappe', F: 'F-Klappe', Gis: 'Gis-Klappe', I: '1. Oktavklappe (Daumen)', II: '2. Oktavklappe (seitlich)' } };
const SAXLOW = ['123|123 B C', '123|123 H C', '123|123 C', '123|123 Cis C']; const SAXMID = ['123|123', '123|123 Es', '123|12-', '123|1--', '123|-2-', '123|---', '123|--- Gis', '12-|---', '12-|--- SB', '1--|---', '-2-|---', '---|---'];
const SAX = { from: 58, sys: '', list: [...SAXLOW, ...SAXMID, ...SAXMID.map((x) => x + ' O'), '---|--- HD O', '---|--- HD HEs O', '---|--- HD HEs SE O', '---|--- HD HEs HF SE O'], keys: { O: 'Oktavklappe (Daumen)', B: 'tiefe B-Klappe', H: 'tiefe H-Klappe', C: 'tiefe C-Klappe', Cis: 'tiefe Cis-Klappe', Es: 'Es-Klappe', Gis: 'Gis-Klappe', SB: 'B-Seitenklappe (rechte Hand)', SE: 'E-Seitenklappe (rechte Hand)', HD: 'D-Handklappe (linke Hand)', HEs: 'Es-Handklappe (linke Hand)', HF: 'F-Handklappe (linke Hand)' } };
const FL = ['123|12- D Es', '123|1-- D Es', '123|--3 D Es', '123|--- D Es', '123|--- D Gis Es', '12-|--- D Es', '1--|1-- D Es', '1--|--- D Es', '1--|--- Es', '---|--- Es'];
const FLOETE = { from: 59, sys: 'Böhmflöte', list: ['123|123 D H', '123|123 D C', '123|123 D Cis', '123|123 D', '123|123 D Es', ...FL, '-23|123 D', '-23|123 D Es', ...FL], keys: { D: 'Daumenklappe', H: 'H-Fußklappe', C: 'C-Fußklappe', Cis: 'Cis-Fußklappe', Es: 'Es-Klappe (kleiner Finger rechts)', Gis: 'Gis-Klappe' } };
const WOOD = { oboe: OBOE, floete: FLOETE, altsax: SAX, tenorsax: SAX };
const und = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} und ${l.at(-1)}` : String(l[0]));
const FINGER = ['Zeigefinger', 'Mittelfinger', 'Ringfinger'];
export const base = (p) => p.base || p.id;
/** Für welche Instrumente das Übetool Griffe kennt */
export const knows = (p) => /^(trompete|tenorhorn|horn|tuba|posaune)$/.test(base(p)) || !!WOOD[base(p)];
/**
 * p: Instrumentenprofil, w: notierter MIDI-Ton → null oder
 * { kind:'ventile'|'zug'|'loecher', kurz (Text unter der Note), text (zum Vorlesen), down?, count?, left?, right?, keys?, note? }
 */
export function griff(p, w) {
  const id = base(p); const m = w + (p.tr || 0); const t = WOOD[id];
  if (t) {
    const s = t.list[w - t.from]; if (!s) return null; const [L, rest] = s.split('|'); const [R, ...k] = rest.split(' '); const keys = k.map((x) => t.keys[x]); const hand = (x, name) => { const l = [...x].map((c, i) => (c === '-' ? null : c === '0' ? 'Zeigefinger nur halb' : FINGER[i])).filter(Boolean); return l.length ? `${name}: ${und(l)}` : ''; };
    const parts = [hand(L, 'Linke Hand'), hand(R, 'Rechte Hand')].filter(Boolean); return { kind: 'loecher', kurz: '', left: [...L], right: [...R], keys, text: [...(parts.length ? parts : ['Alle Hauptklappen offen']), ...(keys.length ? ['Dazu: ' + und(keys)] : [])].join('. ') + '.', note: `Grundgriff${t.sys ? `, ${t.sys}` : ''}. Deine Lehrkraft kennt vielleicht einen besseren für diese Stelle.` };
  }
  const r = brassNote(id, m); if (!r || (p.range && (m < p.range[0] || m > p.range[1]))) return null;
  if (id === 'posaune') return r.d > 6 ? null : { kind: 'zug', kurz: String(r.d + 1), pos: r.d + 1, text: `Zug: ${r.d + 1}. Lage.`, note: '1. Lage ist ganz eingezogen, 7. Lage ganz ausgezogen.' };
  const four = id === 'tuba'; const v = four && FOUR[r.d] ? FOUR[r.d] : VALVES[r.d]; if (!v) return null; const alt = four && (r.d === 5 || r.d === 6) ? VALVES[r.d] : null; const thumb = id === 'horn' && r.side === 'B';
  return { kind: 'ventile', down: v, count: four ? 4 : 3, thumb, kurz: (thumb ? 'D' : '') + (v.join('') || (thumb ? '' : '0')), text: `${v.length ? `Ventil ${und(v)} drücken` : 'Kein Ventil drücken'}${thumb ? ', dazu das Daumenventil' : ''}.`, note: id === 'horn' ? (thumb ? 'Für das Doppelhorn mit Daumenventil. Auf einem einfachen Horn gilt ein anderer Griff.' : 'Für das Doppelhorn und das F-Horn.') : alt ? `Ohne viertes Ventil: Ventil ${und(alt)}.` : '' };
}
