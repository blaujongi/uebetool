// Übezeit am Metronom: Übesession, Tag, Wochenrekord und was bis zum nächsten Ziel fehlt. Nur Rechnen.
// Ein Tag ist { cat?, inst?, l: [{ id, at (Beginn in ms), secs }] }: jeder Lauf des Metronoms ein Eintrag.
import { dayKey, addDays, diary, sessionsOf } from './plan.js';
/** Ohne Plan endet eine Übesession nach so vielen Minuten ohne Metronom */
export const PAUSE = 30;
export const total = (l) => l.reduce((s, x) => s + x.secs, 0);
/** Laufzeit in der jetzigen Übesession. Liegt gerade eine geplante Übesession mit Beginn, gilt sie (ab 15 Minuten davor). */
export function inSession(l, now, frames = []) {
  const at = (t) => { const d = new Date(now); const [h, m] = t.split(':').map(Number); d.setHours(h, m, 0, 0); return d.getTime(); }; const f = frames.find((x) => x.start && now >= at(x.start) - 9e5 && now <= at(x.start) + x.min * 6e4);
  if (f) return total(l.filter((x) => x.at >= at(f.start) - 9e5)); let edge = now; let s = 0; for (const x of [...l].sort((a, b) => b.at - a.at)) { if (edge - (x.at + x.secs * 1000) > PAUSE * 6e4) break; s += x.secs; edge = x.at; } return s;
}
/** data: { days, frames, sessions, metro } → alles für die Anzeige. Rekord: bester der sechs Tage davor. */
export function stand(data, now) {
  const today = dayKey(new Date(now)); const D = new Map(diary(data.days, data.sessions, 'solo', data.metro).map((d) => [d.day, d.secs])); const l = data.metro[today]?.l || []; const F = sessionsOf(data.frames?.[today]);
  let rec = 0; for (let i = 1; i < 7; i++) rec = Math.max(rec, D.get(addDays(today, -i)) || 0);
  return { session: inSession(l, now, F), metro: total(l), heute: D.get(today) || 0, rekord: Math.floor(rec / 60), plan: F.reduce((s, x) => s + x.min, 0) };
}
export const STEPS = [10, 20, 30, 45, 60, 80, 90, 100, 120, 150, 180, 210, 240, 300, 360];
const NAME = { 60: 'eine Stunde', 90: 'anderthalb Stunden', 120: 'zwei Stunden', 180: 'drei Stunden', 240: 'vier Stunden', 300: 'fünf Stunden', 360: 'sechs Stunden' };
export const span = (m) => NAME[m] || `${m} Minuten`; const min = (n) => (n === 1 ? '1 Minute' : `${n} Minuten`);
/** Ansporn: { text, frac (0 bis 1 bis zum nächsten Ziel), next } */
export function spur(s, ziel = 0) {
  const t = s.heute / 60; const goals = [...new Set([...STEPS, ziel, s.plan].filter(Boolean))].sort((a, b) => a - b); const next = goals.find((g) => g > t); const last = [...goals].reverse().find((g) => g <= t) || 0; const rec = s.rekord >= 5 ? s.rekord : 0;
  if (!next) return { text: 'Das ist ein sehr langer Übetag. Jetzt hast du dir eine Pause verdient.', frac: 1, next: 0 };
  const left = Math.max(1, Math.ceil(next - t)); const frac = (t - last) / (next - last); const what = next === ziel ? `ist dein Tagesziel von ${span(next).replace('eine Stunde', 'einer Stunde')} geschafft` : next === s.plan ? `ist dein Übeplan für heute geschafft (${min(next)})` : `hast du ${span(next)} geübt`;
  if (t < 1 / 60) return { text: `Heute noch nicht geübt. Fang einfach mit ${next} Minuten an.${rec ? ` Dein Wochenrekord: ${min(rec)}.` : ''}`, frac: 0, next };
  const head = last && t - last < 1.5 ? (last === ziel ? 'Tagesziel geschafft! ' : last === s.plan ? 'Übeplan geschafft! ' : `Geschafft: ${span(last)} geübt! `) : rec && t > rec ? 'Neuer Wochenrekord! ' : '';
  const go = `${left <= 5 ? 'Nur noch' : 'Noch'} ${min(left)}, dann ${what}.`; const more = Math.ceil(rec - t);
  const tail = !rec || t > rec ? '' : rec < next ? ` Und in ${more <= 1 ? 'einer Minute' : min(more)} fällt der Wochenrekord von ${min(rec)}!` : rec - next <= 45 ? ` Schaffst du auch den Wochenrekord von ${min(rec)}?` : '';
  return { text: head + go + tail, frac, next };
}
