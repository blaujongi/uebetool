// „Nicht übernommen“: Zeichen, die beim Import wegfallen, und das schnelle Nachtragen. Nur Rechnen.
import { renumber } from './model.js';
/** MusicXML-Zeichen, die das Notenmodell nicht kennt */
export const LOST = { tremolo: 'Tremolo', arpeggiate: 'Arpeggio', 'non-arpeggiate': 'Akkordklammer', glissando: 'Glissando', slide: 'Glissando', schleifer: 'Schleifer', shake: 'Triller mit Schüttler', 'delayed-turn': 'Doppelschlag nach der Note', 'inverted-turn': 'umgekehrter Doppelschlag', 'vertical-turn': 'Doppelschlag', haydn: 'Haydn-Ornament', 'up-bow': 'Aufstrich', 'down-bow': 'Abstrich', harmonic: 'Flageolett', 'open-string': 'leere Saite', 'thumb-position': 'Daumenlage', stopped: 'gestopft', 'open': 'offen', 'snap-pizzicato': 'Bartók-Pizzicato', 'double-tongue': 'Doppelzunge', 'triple-tongue': 'Tripelzunge', fingering: 'Fingersatz', fret: 'Bund', string: 'Saite', caesura: 'Zäsur', scoop: 'Anschleifen', plop: 'Plop', doit: 'Doit', falloff: 'Fall', spiccato: 'Spiccato', stress: 'Betonung', unstress: 'unbetont', pedal: 'Pedal', harmony: 'Akkordsymbol', 'figured-bass': 'Generalbass', damp: 'dämpfen', 'measure-repeat': 'Taktwiederholung' };
/** Eintrag am Takt, gleiche Zeichen werden gezählt. id: Kennung des Takts, sie bleibt auch nach dem Einfügen von Takten gültig */
export function noteLost(score, measure, tag) { const t = LOST[tag]; if (!t) return; score.lost ||= []; const x = score.lost.find((q) => q.m === measure.id && q.t === t); if (x) x.n++; else score.lost.push({ m: measure.id, t, n: 1 }); }
export const openLost = (score) => (score.lost || []).filter((x) => !x.done && score.measures.some((m) => m.id === x.m));

const DYNS = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'sf', 'sfz', 'fp'];
/** Zeichen zum Nachtragen: [Kennung, Name, gehört zu 'note' oder 'takt'] */
export const SIGNS = [['Dynamik', DYNS.map((d) => ['dyn:' + d, d, 'note'])], ['Gabel', [['hp:<', 'crescendo ab hier', 'note'], ['hp:>', 'decrescendo ab hier', 'note'], ['hpe', 'Gabel endet hier', 'note']]], ['Sprünge', [['segno', 'Segno', 'takt'], ['coda', 'Coda', 'takt'], ['toCoda', 'To Coda', 'takt'], ['fine', 'Fine', 'takt'], ['jump:dc', 'D. C.', 'takt'], ['jump:ds', 'D. S.', 'takt']]], ['Weiteres', [['ferm', 'Fermate', 'note'], ['br', 'Atemzeichen', 'note'], ['orn:trill', 'Triller', 'note'], ['orn:turn', 'Doppelschlag', 'note'], ['orn:mordent', 'Mordent', 'note'], ['orn:prall', 'Praller', 'note'], ['text', 'Text …', 'note']]]];
export const signKind = (k) => SIGNS.flatMap(([, l]) => l).find(([x]) => x === k)?.[2] || 'note';
/** Noten und Pausen eines Takts in der ersten Stimme der Zeile, ohne Vorschläge */
export const slots = (score, pi, mi) => (score.parts[pi].m[mi]?.v[0]?.ev || []).filter((e) => !e.gr);
/** Zeichen eintragen. at: Platz im Takt, gezählt ab 0 */
export function addSign(score, pi, mi, at, sign, text = '') {
  const [k, v] = sign.split(':'); const m = score.measures[mi]; if (!m) return false; if (signKind(sign) === 'takt') { if (k === 'jump') { m.jump = v; delete m.jumpText; } else m[k] = true; renumber(score); return true; }
  const l = slots(score, pi, mi); const e = l[Math.min(Math.max(0, at), l.length - 1)]; if (!e) return false; if (k === 'text') { if (!text) return false; e.text = e.text && e.text !== text ? `${e.text} ${text}` : text; } else e[k] = v ?? true; return true;
}
const WORDS = /^(cresc|crescendo|decresc|decrescendo|dim|dimin|diminuendo|rit|ritard|ritardando|ritenuto|riten|rall|rallentando|accel|accelerando|string|stringendo|allarg|allargando|tempo|dolce|dolciss|dolcissimo|cant|cantabile|espr|espressivo|legato|leggiero|leggero|staccato|stacc|marcato|marc|ten|tenuto|sostenuto|sost|pesante|sempre|subito|simile|sim|poco|molto|meno|più|piu|mosso|con|moto|brio|grazioso|maestoso|agitato|tranquillo|calando|morendo|perdendosi|smorz|smorzando|rubato|solo|soli|tutti|pizz|pizzicato|arco|tremolo|trem|sordino|sord|senza|a|al|alla|e|ed|ma|non|troppo|fine|coda|capo|segno|dal|da|to|d\.?c|d\.?s|allegro|allegretto|andante|andantino|adagio|largo|larghetto|lento|moderato|presto|vivace|vivo|scherzando|semplice|langsam|schnell|lebhaft|ruhig|bewegt|breit|zart|innig|gesungen|dämpfer|mit|ohne)$/i; const WEAK = /^(a|al|alla|e|ed|ma|non|con|poco|più|piu|to|da|dal|d\.?c|d\.?s|mit|ohne|ten|sim|string|solo)$/i;
const bare = (t) => t.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
/**
 * Wörter einer Seite deuten. words: [{ text, conf, x, y, w, h }], lines: [{ top, low, notes: [{ x, mi, at }] }] in denselben Bildpunkten.
 * Liefert Vorschläge { mi, at, sign, text }, jeweils zum Bestätigen.
 */
export function readSigns(words, lines) {
  const ok = words.filter((w) => w.conf >= 55 && (WORDS.test(bare(w.text)) || DYNS.includes(bare(w.text)))); const runs = []; for (const w of ok.sort((a, b) => a.y - b.y || a.x - b.x)) { const r = runs.find((q) => Math.abs(q.y + q.h / 2 - w.y - w.h / 2) < Math.max(q.h, w.h) * 0.7 && w.x - (q.x + q.w) < 2.2 * Math.max(q.h, w.h) && w.x + w.w > q.x && w.x > q.x); if (r) { r.text += ' ' + w.text; r.w = w.x + w.w - r.x; r.h = Math.max(r.h, w.h); } else runs.push({ ...w }); }
  const out = []; for (const r of runs) {
    const t = r.text.trim().replace(/,$/, '.').replace(/( (a|e|ed|al|alla))+$/i, ''); const all = t.split(/\s+/); if (all.every((x) => WEAK.test(bare(x))) && !/^d\.? ?[cs]/i.test(t)) continue; const mid = r.y + r.h / 2; const L = lines.map((l) => ({ l, d: mid < l.top ? l.top - mid : mid > l.low ? mid - l.low : 0 })).sort((a, b) => a.d - b.d)[0]?.l; if (!L?.notes.length) continue; const dyn = DYNS.includes(bare(t)) ? bare(t) : ''; if (dyn && dyn.length < 2 && r.conf < 80) continue;
    const n = L.notes.reduce((a, b) => (Math.abs(b.x - r.x) < Math.abs(a.x - r.x) ? b : a)); const sign = dyn ? 'dyn:' + dyn : /^d\.? ?c|da capo/i.test(t) ? 'jump:dc' : /^d\.? ?s|dal segno/i.test(t) ? 'jump:ds' : /^fine\W*$/i.test(t) ? 'fine' : /^to coda/i.test(t) ? 'toCoda' : /^coda\W*$/i.test(t) ? 'coda' : 'text'; out.push({ mi: n.mi, at: n.at, sign, text: sign === 'text' ? t : '' });
  } return out.sort((a, b) => a.mi - b.mi || a.at - b.at);
}
/** Notenzeilen einer Originalseite mit der Lage ihrer Noten, aus den Bildorten der Erkennung */
export function pageLines(score, pi, page) {
  const out = []; let cur = null; score.measures.forEach((m, mi) => { const ev = slots(score, pi, mi); ev.forEach((e, at) => { if (e.img?.[0] !== page) return; const [, x, y] = e.img; const prev = cur?.notes[cur.notes.length - 1]; if (!cur || m.sys !== undefined && prev?.mi !== mi && (m.sys || m.page) || (prev && x < prev.x - 60)) { cur = { ys: [], notes: [] }; out.push(cur); } cur.ys.push(y); cur.notes.push({ x, mi, at }); }); });
  return out.map((l) => ({ top: Math.min(...l.ys), low: Math.max(...l.ys), notes: l.notes }));
}
