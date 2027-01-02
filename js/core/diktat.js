// Gesprochene Angaben zu einem Übeabschnitt: „Takt 287 bis 288, Rhythmus, Viertel gleich 80“
import { parseSections, wordNumber } from './sections.js'; import { readings } from './zeichen.js'; import { beatChoices, pulse } from './timeline.js'; import { contexts } from './model.js';
/** Vorschläge für den Übeschwerpunkt */
export const FOCI = ['Rhythmus', 'Tempo', 'Intonation', 'Artikulation', 'Läufe', 'Dynamik'];
export const words = (t) => String(t || '').split(',').map((x) => x.trim()).filter(Boolean);
/** Ein Wort an- oder abwählen; freier Text bleibt stehen */
export const flip = (t, w) => { const l = words(t); const i = l.findIndex((x) => x.toLowerCase() === w.toLowerCase()); if (i >= 0) l.splice(i, 1); else l.push(w); return l.join(', '); };
const Q = { ganze: 4, halbe: 2, viertel: 1, achtel: 0.5, sechzehntel: 0.25 }; const NO = '(\\d{1,3}|[a-zäöüß]{3,})';
/** Tempo aus dem Text nehmen: { tempo: { v, q } | null, rest }; q ist die Länge des Schlags in Vierteln, null ohne Notenwert */
export function spokenTempo(text) {
  const num = (x) => { const v = /^\d/.test(x) ? +x : wordNumber(x.toLowerCase()); return v >= 10 && v <= 400 ? v : null; }; let tempo = null; let rest = String(text || '');
  const cut = (re, f) => { if (tempo) return; rest = rest.replace(re, (all, ...g) => { const t = tempo ? null : f(g); if (!t) return all; tempo = t; return ', '; }); };
  cut(new RegExp(`(?:\\b(?:mit|im|in)\\s+)?(?:\\btempo[:\\s]+)?(punktierten?\\s+)?\\b(ganze|halbe|viertel|achtel|sechzehntel)(?:n|noten?)?\\s*(?:=|ist gleich|gleich|ist|sind|auf|mit|in|bei|zu)\\s*${NO}(?![\\d/])`, 'gi'), ([dot, k, n]) => { const v = num(n); return v && { v, q: Q[k.toLowerCase()] * (dot ? 1.5 : 1) }; });
  cut(new RegExp(`(?:\\b(?:mit|im|in)\\s+)?\\btempo\\s*(?:=|ist gleich|gleich|ist|auf|von|:)?\\s*${NO}(?:\\s*(?:bpm|schläge))?(?![\\d/])`, 'gi'), ([n]) => { const v = num(n); return v && { v, q: null }; });
  return { tempo, rest: rest.replace(/\s+,/g, ',').replace(/^[\s,]+|[\s,]+$/g, '') };
}
const clean = (t) => t.replace(/^(?:(?:und|mit|dem|der|den|als|für|übe|üben|übeschwerpunkt|übehinweis|schwerpunkt|hinweis|auf)\b[:\s]*)+/i, '').replace(/[\s.]+$/, '').trim(); const big = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** { range (wie parseSections) | null, options (mehrere mögliche Stellen), error, hinweis, tempo } */
export function spokenSection(text, score, rows = null) {
  const { tempo, rest } = spokenTempo(text); const read = (x) => readings(x, score, rows); const ok = (x) => x.hit || x.options.length; const out = (x, hinweis) => ({ range: x.hit, options: x.options, error: '', hinweis, tempo }); const plain = read(rest); if (ok(plain)) return out(plain, '');
  let got = null; const hints = []; for (const part of rest.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean)) { if (got) { hints.push(part); continue; } const T = part.split(/\s+/); for (let n = T.length; n > 0 && !got; n--) { const x = read(T.slice(0, n).join(' ')); if (ok(x)) { got = x; if (n < T.length) hints.push(T.slice(n).join(' ')); } } if (!got) hints.push(part); }
  return got ? out(got, hints.map(clean).filter(Boolean).map(big).join(', ')) : { range: null, options: [], error: plain.error, hinweis: '', tempo };
}
const mate = (score, from) => contexts(score, score.parts[0])[from].time;
/** Eingestelltes Tempo eines Abschnitts: { v, q, ziel } oder null */
export const tempoOf = (s) => { const q = s.set?.q || 1; if (!s.set?.bpm) return null; const o = s.set.program; return { v: Math.round(s.set.bpm / q), q, ziel: o && o.auto === false && o.target ? Math.round((o.target * (o.q || q)) / q) : null }; };
/** Tempo setzen: t { v, q, ziel }. Passt der Notenwert nicht zur Taktart, gilt dasselbe Tempo im üblichen Schlag. Alle anderen Einstellungen bleiben. */
export function setTempo(piece, s, t) {
  const time = mate(piece.score, s.from); const hit = t.q ? beatChoices(time).find((x) => x.q === t.q && x.mode !== 'g') : null; const p = hit || pulse(time, s.set?.click?.pulse || 'auto'); const q = t.q || p.q; const old = s.set || {}; const bpm = t.v * q; const set = { ...old, bpm, q: p.q, click: { ...old.click, pulse: hit ? hit.mode : old.click?.pulse || 'auto' } };
  const ziel = t.ziel ? Math.round((t.ziel * q) / p.q) : null; const now = Math.round(bpm / p.q);
  if (ziel || (old.program && old.view === 'trainer')) { const o = { ...old.program, q: p.q, target: ziel || Math.max(now, 5), auto: false }; delete o.eigen; o.start = ziel && now < ziel ? now : Math.max(5, Math.round(o.target * 0.7)); if (o.mode === 'festigen') o.start = Math.max(5, Math.round(o.start / 5) * 5); set.program = o; } else if (old.program?.auto === false && t.ziel === null) set.program = { ...old.program, auto: true };
  s.set = set; s.fest = true; if (piece.practice?.sec === s.id) piece.practice.sec = null; return s;
}
/** Viele Abschnitte in einem Zug: „443-451, Rhythmus, 475-477, Viertel = 80“ → [{ text, range, options, hinweis, tempo }]. Was keine Takte nennt, gehört zum Abschnitt davor. prep: Schreibweise je Stück (Abschnittszeichen) */
export function spokenList(text, score, rows = null, prep = (x) => x) {
  const out = []; const wrong = []; const last = () => out[out.length - 1]; const parts = String(text || '').replace(/,\s*(?=(?:z(?:ä|ae)hlzeit|schlag|zz))/gi, ' ').split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  for (const raw of parts) {
    const t = prep(raw); const many = parseSections(t, score, rows); const x = many.length > 1 && many.every((r) => !r.error) ? { options: [] } : spokenSection(t, score, rows); if (x.range || x.options.length) { out.push({ ...x, text: raw }); continue; } if (many.length && many.every((r) => !r.error)) { out.push(...many.map((r) => ({ range: r, options: [], hinweis: '', tempo: null, text: '' }))); continue; }
    if (/\d\s*[-–]\s*\d|^\d+$|\btakt/i.test(raw) || !out.length) { wrong.push({ text: raw, error: x.error }); continue; } const q = spokenTempo(raw); if (q.tempo) last().tempo = q.tempo; const w = clean(q.rest); if (w) last().hinweis = [last().hinweis, big(w)].filter(Boolean).join(', ');
  } return { list: out, wrong };
}
