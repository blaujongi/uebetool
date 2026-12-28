// Einfacher Modus: Sterne, ein verständlicher Tipp, Aufgaben. Nur Rechnen und Texte.
import { covers } from './stelle.js';
export const SPEEDS = [['langsam', 'Langsam', 0.6], ['mittel', 'Mittel', 0.8], ['normal', 'Normal', 1]];
export const factor = (k) => (SPEEDS.find(([x]) => x === k) || SPEEDS[0])[2]; export const faster = (k) => SPEEDS[SPEEDS.findIndex(([x]) => x === k) + 1]?.[0] || null;
/** Häufigster Grund → was jetzt hilft */
const TIPS = [[/früh/, 'Warte auf den Klick und spiele erst dann.'], [/spät/, 'Atme vorher ein und spiele genau mit dem Klick los.'], [/kurz/, 'Halte die Töne länger aus, bis der nächste kommt.'], [/lang/, 'Hör rechtzeitig auf, damit die Pause still bleibt.'], [/Oktave/, 'Der Ton war richtig, aber zu hoch oder zu tief angesetzt. Hör ihn dir noch einmal an.'], [/falscher Ton/, 'Schau dir die Noten in Ruhe an und spiele jeden Ton erst einzeln.'], [/hoch/, 'Einige Töne waren etwas zu hoch. Stimme dein Instrument und hör genau hin.'], [/tief/, 'Einige Töne waren etwas zu tief. Stimme dein Instrument und hör genau hin.'], [/ausgelassen/, 'Hier fehlten Töne. Spiele langsamer, dann schaffst du jeden.'], [/zusätzlich/, 'Es kamen Töne dazu, die nicht dastehen. Setze jeden Ton nur einmal an.']];
export const tipFor = (why) => TIPS.find(([re]) => re.test(why || ''))?.[1] || '';
/** Sterne: einer fürs Üben, zwei ab 60, drei ab 85 von 100 */
export const starsFor = (ok, bad) => { const n = ok + bad; const q = n ? ok / n : 0; return q >= 0.85 ? 3 : q >= 0.6 ? 2 : 1; };
/**
 * r: gespeicherte Übesitzung → { heard, stars, title, good, tip, bar }
 * Zuerst das Gelungene, dann ein einziger Tipp. bar: Takt, der sich langsam lohnt.
 */
export function friendly(r, more = true) {
  const bad = r.bad + (r.extra || 0); const n = r.ok + bad; if (n < 3) return { heard: false, stars: 0, title: 'Ich habe dich kaum gehört', good: 'Bewertet werden nur Töne, die das Mikrofon sicher erkennt.', tip: 'Geh näher ans Gerät und spiele kräftig, am besten in einem ruhigen Zimmer.', bar: null };
  const stars = starsFor(r.ok, bad); const by = new Map(); for (const x of r.detail?.notes || []) if (x.state === 'ok' || x.state === 'bad') { const b = by.get(x.takt) || { ok: 0, bad: 0 }; b[x.state]++; by.set(x.takt, b); } const clean = [...by].filter(([k, b]) => k && !b.bad && b.ok > 1).map(([k]) => k).slice(0, 4);
  const list = clean.length > 1 ? `${clean.slice(0, -1).join(', ')} und ${clean.at(-1)}` : clean[0]; const good = [r.ok ? `${r.ok} von ${n} Tönen waren richtig.` : 'Du hast es ausprobiert, das ist der erste Schritt.', clean.length ? `${clean.length > 1 ? 'Die Takte' : 'Takt'} ${list} ${clean.length > 1 ? 'waren' : 'war'} fehlerfrei.` : ''].filter(Boolean).join(' ');
  const all = {}; for (const b of r.bars || []) for (const [w, k] of Object.entries(b.why)) all[w] = (all[w] || 0) + k; const top = Object.entries(all).sort((a, b) => b[1] - a[1])[0]?.[0]; const bar = (r.bars || []).find((b) => b.takt && b.takt !== 'Auftakt')?.takt ?? null;
  return { heard: true, stars, title: ['', 'Guter Anfang!', 'Das klappt schon gut!', 'Stark gespielt!'][stars], good, tip: bad ? tipFor(top) : more ? 'Alles richtig. Probiere es jetzt etwas schneller.' : 'Alles richtig. Such dir gleich die nächste Stelle aus.', bar: bad ? bar : null };
}

/* ---------- Aufgaben: Einträge im Übeplan mit soll (wie oft) und sterne (schon geschafft) ---------- */
export const goalOf = (x) => x.soll || 1; export const starsOf = (x) => Math.min(goalOf(x), x.done ? goalOf(x) : x.sterne || 0);
/** Ein Stern mehr; beim letzten ist die Aufgabe erledigt. secs: dabei geübte Zeit */
export function addStar(x, secs, now) { if (x.done) return x; const y = { ...x, sterne: (x.sterne || 0) + 1, secs: (x.secs || 0) + Math.round(secs) }; if (y.sterne >= goalOf(y)) { y.done = { at: now, secs: Math.max(60, y.secs) }; delete y.secs; } return y; }
/** Welche Aufgabe gehört zum gespielten Bereich? Die gespielte Stelle muss die ganze Aufgabe enthalten. secOf(x) → { from, to } oder null für das ganze Stück */
export const matching = (list, piece, from, to, last, secOf, at = {}) => { const l = list.filter((x) => x.piece === piece && !x.done).filter((x) => { const s = secOf(x) || { from: 0, to: last }; return covers({ from, to, ...at }, { ...s, to: Math.min(s.to, last) }); }); return l.sort((a, b) => (b.sec ? 1 : 0) - (a.sec ? 1 : 0))[0] || null; };
/** Sterne je Tag, Montag bis Sonntag */
export const weekStars = (days, week) => week.map((d) => (days[d] || []).reduce((n, x) => n + starsOf(x), 0));
/** Eingetippte Dauer in Sekunden: „7“, „4,5“, „4:30“, „90 s“; null bei Unsinn, unter 5 Sekunden oder über einer Stunde */
export function parseMinutes(t) {
  const x = String(t).trim().toLowerCase().replace(',', '.').replace(/\s*(minuten?|min\.?|m)$/, ''); let m; let s = null;
  if ((m = /^(\d+):([0-5]?\d)$/.exec(x))) s = +m[1] * 60 + +m[2]; else if ((m = /^(\d+)\s*(s|sek\.?|sekunden?)$/.exec(x))) s = +m[1]; else if (/^\d+(\.\d+)?$/.test(x)) s = Math.round(+x * 60);
  return s >= 5 && s <= 3600 ? s : null;
}
