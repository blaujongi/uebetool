// Intonationsanalyse: sucht in gemessenen Tönen nach Mustern und schlägt Maßnahmen vor. Reine Rechnung ohne Oberfläche.
// Vorzeichen: Cent > 0 = zu hoch. m = klingender MIDI-Ton, w = notierter MIDI-Ton.
import { midiName } from '../core/model.js';

const C = 346000; // Schallgeschwindigkeit in mm/s bei rund 25 °C Luft im Instrument
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const med = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

/** Rohrlänge eines offenen Blechblasinstruments in mm; f0 = MIDI-Ton des 1. Naturtons */
export const tubeLength = (f0) => C / (2 * hz(f0));
/** Zugweg in mm, der einen Ton um x Cent ändert. Ein Zug hat zwei Schenkel, deshalb die halbe Rohrlänge. */
export const slideMm = (f0, steps, cents) => (tubeLength(f0) * 2 ** (steps / 12) * (2 ** (Math.abs(cents) / 1200) - 1)) / 2;

// Naturtöne: Halbtöne über dem 1. Naturton und reine Abweichung von der gleichstufigen Stimmung
const H = { 2: [12, 0], 3: [19, 2], 4: [24, 0], 5: [28, -14], 6: [31, 2], 8: [36, 0], 9: [38, 4], 10: [40, -14], 12: [43, 2], 16: [48, 0] };
export const VALVES = ['ohne Ventil', '2. Ventil', '1. Ventil', 'Ventile 1+2', 'Ventile 2+3', 'Ventile 1+3', 'Ventile 1+2+3'];
/** Rechnerisch zu hoch, wenn jedes Ventil für sich genau stimmt */
export const VALVE_THEORY = (() => { const a = (n) => 2 ** (n / 12) - 1; const x = (n, ...v) => 1200 * Math.log2(2 ** (n / 12) / (1 + v.reduce((s, k) => s + a(k), 0))); return [0, 0, 0, x(3, 2, 1), x(4, 3, 1), x(5, 3, 2), x(6, 3, 2, 1)]; })();

/** Üblicher Griff: wenigste Halbtöne unter einem Naturton. */
function fingering(m, f0, partials, max = 6) {
  let best = null; for (const h of partials) { const d = f0 + H[h][0] - m; if (d >= 0 && d <= max && (!best || d < best.d)) best = { d, h }; } return best;
}
const ALL = [2, 3, 4, 5, 6, 8, 9, 10, 12, 16];
export const BRASS = {
  tuba: { f0: 29, four: true, main: 'Hauptstimmzug' }, trompete: { f0: 46, main: 'Hauptstimmzug', kick: true }, tenorhorn: { f0: 34, main: 'Hauptstimmzug' }, posaune: { f0: 34, slide: true, main: 'Stimmzug am Schallstück' }, horn: { f0: 34, horn: true, main: 'Hauptstimmzug' },
};
export function brassNote(id, m) {
  const b = BRASS[id]; if (!b) return null;
  if (b.horn) { const B = m >= 61; const r = fingering(m, B ? 34 : 29, B ? [3, 4, 6, 8, 9, 12, 16] : [2, 3, 4, 5, 6, 8]); return r && { ...r, side: B ? 'B' : 'F', f0: B ? 34 : 29 }; }
  const r = fingering(m, b.f0, ALL); if (r) return { ...r, f0: b.f0 };
  if (b.four && m >= b.f0) { const d = b.f0 + 12 - m; return d >= 7 && d <= 11 ? { d, h: 2, f0: b.f0 } : m === b.f0 ? { d: 0, h: 1, f0: b.f0 } : null; } return null;
}

/** Quellen zu den typischen Schwierigkeiten */
export const SOURCES = [
  ['Brass Techniques and Pedagogy, Kapitel Akustik (Naturtöne und Ventilkombinationen in Cent)', 'https://pressbooks.palni.org/brasstechniquesandpedagogy/?p=73'],
  ['Brass Techniques and Pedagogy, Kapitel Intonation', 'https://pressbooks.palni.org/brasstechniquesandpedagogy/chapter/pitch-and-intonation/'],
  ['Tuba: Stimmreihenfolge der Züge', 'https://sites.uni.edu/drfun/articles/tuning.html'],
  ['The Instrumentalist: Intonation Problems of the Euphonium', 'https://theinstrumentalist.com/november-2013/intonation-problems-of-the-euphonium/'],
  ['Tuning the French Horn', 'https://colindorman.com/tuning-the-french-horn/'],
  ['International Clarinet Association: Tips for Tuning', 'https://clarinet.org/?p=3257'],
  ['D’Ansr: Tuning Tips for Clarinet', 'https://www.dansr.com/resources/tuning-tips-for-clarinet'],
  ['Oboehelp: Intonation Remedies', 'https://oboehelp.com/intonation-remedies/'],
  ['The Instrumentalist: A Guide to Better Flute Intonation', 'https://theinstrumentalist.com/september-2011/a-guide-to-better-flute-intonation/'],
  ['The Instrumentalist: Difficult Bassoon Notes', 'https://theinstrumentalist.com/october-2008/difficult-bassoon-notes/'],
  ['D’Ansr: Saxophone Intonation', 'https://www.dansr.com/resources/saxophone-intonation-tendencies-voicing-embouchure-and-alternate-fingerings'],
  ['Woodwind Doubling Resource Project: Intonation und Lautstärke', 'https://homepages.bluffton.edu/~schatta/WoodwindDoublingResourceProject/Intonation.html'],
];

/** Typische Stellen. w: notierte MIDI-Töne, dir: erwartete Richtung (0 = je nach Instrument), fix: Maßnahmen */
const R = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const WOOD = {
  klarinette: { len: (w, m) => C / (4 * hz(w >= 71 ? m - 19 : m)), part: 'Birne', max: 3, loud: -1, spots: [
    { name: 'Kurze Griffe {67} bis {70}', w: R(67, 70), dir: 1, fix: { 1: ['Zusätzlich Finger der rechten Hand schließen (Resonanzgriff), zum Beispiel Ring- und Mittelfinger rechts, bis der Ton passt.', 'Bleiben nur diese Töne zu hoch, die Birne {mm} mm herausziehen und die übrigen Töne danach neu prüfen. Kurze Griffe reagieren am stärksten auf die Birne.'], '-1': ['Birne ganz hineinschieben und auf den Resonanzgriff verzichten.', 'Blatt prüfen: Ein zu leichtes Blatt lässt die kurzen Griffe absinken.'] } },
    { name: '{52} und {71} (alle Löcher geschlossen)', w: [52, 71], dir: 0, fix: { 1: ['Becher {mm} mm herausziehen. Das wirkt fast nur auf diese beiden Töne.'], '-1': ['Becher ganz hineinschieben, mehr Luft stützen und den Ansatz nicht nachgeben lassen.'] } },
    { name: 'Unterstück: {54} bis {61} und {73} bis {80}', w: [...R(54, 61), ...R(73, 80)], dir: 0, fix: { 1: ['Verbindung zwischen Ober- und Unterstück {mm} mm herausziehen, wenn die Töne der linken Hand bereits stimmen.', 'Einzelne Töne mit den Fingern dicht über den nächsten Löchern abschatten.'], '-1': ['Ober- und Unterstück ganz zusammenschieben und dafür lieber die Birne etwas ziehen.'] } },
    { name: 'Hohe Lage ab {85}', w: R(85, 98), dir: 0, fix: { 1: ['Rachen weiter öffnen (Vokal „o“), Druck auf das Blatt verringern und einen Ersatzgriff probieren.'], '-1': ['Zunge höher (Vokal „i“), Luft schneller führen und einen Ersatzgriff probieren.'] } }] },
  oboe: { len: null, part: null, loud: -1, spots: [
    { name: 'Tiefe Lage b bis f′', w: R(58, 65), dir: -1, fix: { '-1': ['Rohr etwas weiter in den Mund nehmen, Lippen runder schließen und leiser spielen. Mundraum offen lassen.'], 1: ['Rohr etwas weiter herausnehmen und Kiefer senken.'] } },
    { name: 'Halbloch-Töne cis″, d″, es″', w: [73, 74, 75], dir: 1, fix: { 1: ['Kiefer senken und das Rohr ein kleines Stück aus dem Mund rollen.', 'Halbloch weniger weit öffnen. Hilft das nicht, die Einstellung der Halblochklappe prüfen lassen.'], '-1': ['Rohr etwas hineinrollen, Halbloch vollständig öffnen.'] } },
    { name: 'e″', w: [76], dir: 1, fix: { 1: ['Mundraum öffnen, Rohr herausrollen. Zur Stabilisierung die tiefe H-Klappe hinzunehmen.'], '-1': ['Rohr etwas hineinrollen und mehr stützen.'] } },
    { name: 'b″', w: [82], dir: -1, fix: { '-1': ['Rohr weiter hineinrollen als bei a″, mehr Luft, Vokal „i“ und die C-Klappe hinzunehmen.'], 1: ['Kiefer senken, Vokal „o“.'] } },
    { name: 'Hohes e‴ und f‴', w: [88, 89], dir: -1, fix: { '-1': ['Rohr hineinrollen, Stütze erhöhen und prüfen, ob As- und Es-Klappe ganz gedrückt sind.'], 1: ['Älteres oder zu geschlossenes Rohr wechseln, nicht beißen.'] } }] },
  floete: { len: (w, m) => C / (2 * hz(w >= 74 ? (w >= 86 ? m - 19 : m - 12) : m)), part: 'Kopfstück', max: 8, loud: 1, spots: [
    { name: 'cis″', w: [73], dir: 1, fix: { 1: ['Finger hinzunehmen, zum Beispiel Ringfinger links mit Mittel- und Ringfinger rechts, und den Luftstrahl tiefer richten.'], '-1': ['Luftstrahl höher richten, zusätzliche Finger weglassen.'] } },
    { name: 'cis‴', w: [85], dir: -1, fix: { '-1': ['Keine zusätzlichen Finger verwenden, Luftstrahl höher richten und Kopf leicht heben.'], 1: ['Luftstrahl tiefer richten.'] } },
    { name: 'Tiefe Lage c′ bis f′', w: R(60, 65), dir: -1, fix: { '-1': ['Mundloch weniger abdecken, Luftstrahl höher richten und schneller führen.'], 1: ['Mundloch etwas mehr abdecken.'] } },
    { name: 'Dritte Oktave es‴ bis as‴', w: R(87, 92), dir: 1, fix: { 1: ['Kiefer senken und weniger Luft geben. Zu viel Luft treibt diese Töne hoch.', 'e‴: kleinen Finger rechts weglassen. fis‴: Mittel- statt Ringfinger rechts. as‴: Mittel- und Ringfinger rechts hinzunehmen.'], '-1': ['Flöte beim Lösen des Daumens nicht zu dir drehen lassen.'] } },
    { name: 'h‴ und c⁗', w: [95, 96], dir: 1, fix: { 1: ['h‴: Mittelfinger rechts hinzunehmen. c⁗: Ersatzgriff aus der Grifftabelle probieren und Kiefer senken.'], '-1': ['Luftstrahl höher richten.'] } }] },
  fagott: { len: null, part: null, loud: -1, spots: [
    { name: 'Tiefes D und E', w: [38, 40], dir: 1, fix: { 1: ['Vokal „o“ formen und den Kiefer senken.'], '-1': ['Mehr Luft und Ansatz rundum etwas fester schließen.'] } },
    { name: 'es', w: [51], dir: 0, fix: { 1: ['Resonanzklappe für den kleinen Finger links hinzunehmen.'], '-1': ['Mehr Luftstütze; den Griff mit Resonanzklappe gegenprüfen.'] } },
    { name: 'e und f', w: [52, 53], dir: 0, fix: { 1: ['Lippe locker eingerollt lassen, Kiefer senken.'], '-1': ['Lippe eingerollt halten und mehr Luft stützen.'] } },
    { name: 'fis und fis′', w: [54, 66], dir: 1, fix: { 1: ['Halbloch weiter öffnen und das Rohr weich polstern, nicht mit den Lippen zusammendrücken.'], '-1': ['Mehr Luft stützen.'] } },
    { name: 'g', w: [55], dir: 1, fix: { 1: ['Resonanzklappe (kleiner Finger links) hinzunehmen.'], '-1': ['Resonanzklappe weglassen und mehr stützen.'] } }] },
  sax: { len: (w, m) => C / (2 * hz(w >= 74 ? m - 12 : m)), part: 'Mundstück', max: 8, loud: -1, spots: [
    { name: '{73} (ohne Finger)', w: [73], dir: -1, fix: { '-1': ['Zunge höher (Vokal „i“), Luft schneller führen und einen Resonanz- oder Ersatzgriff probieren.'], 1: ['Zunge tiefer, Vokal „o“.'] } },
    { name: '{74}, {75}, {76} (mit Oktavklappe)', w: [74, 75, 76], dir: 1, fix: { 1: ['Zunge tiefer, Mundraum weiter (Vokal „o“). Bei langen Tönen einen tieferen Ersatzgriff nehmen, zum Beispiel ohne tiefe Klappen gegenprüfen.'], '-1': ['Oktavklappe und Polster auf Dichtheit prüfen.'] } },
    { name: 'Palmklappen {86} bis {89}', w: R(86, 89), dir: 1, fix: { 1: ['Nicht beißen, Kiefer senken, Vokal „o“. Tiefere Ersatzgriffe probieren.'], '-1': ['Luft schneller führen, Blattstärke prüfen.'] } }] },
};
WOOD.altsax = WOOD.sax; WOOD.tenorsax = WOOD.sax;

/** {71} in einem Stellennamen ist ein notierter MIDI-Ton; nm(w) liefert den Tonnamen für die Anzeige */
const spotName = (s, nm) => s.name.replace(/\{(\d+)\}/g, (_, w) => nm(+w));

/** Kurze Übersicht der typischen Stellen für ein Instrument. nm: notierter MIDI-Ton → Tonname */
export function knowledge(id, nm = midiName) {
  if (BRASS[id]) {
    const b = BRASS[id]; const out = [
      ['5. Naturton', 'von Natur aus etwa 14 Cent zu tief', b.slide ? 'Zug etwas kürzer nehmen als sonst.' : 'Ansatz etwas fester oder einen Ersatzgriff nehmen.'], ['6. Naturton', 'rechnerisch 2 Cent, bei vielen Instrumenten deutlich zu hoch', b.slide ? 'Zug etwas weiter hinaus.' : 'Ansatz lockern, Vokal „o“, Ersatzgriff.'], ['7. Naturton', 'etwa 31 Cent zu tief', b.slide ? 'Zug deutlich kürzer, Töne auf der 1. Position damit meiden.' : 'Nicht verwenden.']];
    if (!b.slide) out.push(['2. Ventil und 1. Ventil allein', 'oft rund 5 Cent zu tief, weil Hersteller die Bögen als Kompromiss für die Kombinationen etwas länger bauen', 'Bogen ein kleines Stück hineinschieben.'], ['Ventile 1+2', `rechnerisch bis ${Math.round(VALVE_THEORY[3])} Cent zu hoch`, '3. Ventil allein probieren oder die Bögen 1 und 2 leicht ziehen.'], ['Ventile 2+3', 'je nach Bogen zu tief oder zu hoch', '3. Ventilbogen einstellen.'], ['Ventile 1+3', `rechnerisch bis ${Math.round(VALVE_THEORY[5])} Cent zu hoch`, b.kick ? '3. Zug beim Spielen ausfahren.' : b.horn ? 'Auf die andere Hornseite wechseln oder die Hand weiter schließen.' : '4. Ventil nehmen, falls vorhanden.'], ['Ventile 1+2+3', `rechnerisch bis ${Math.round(VALVE_THEORY[6])} Cent zu hoch`, b.kick ? '3. Zug weit ausfahren.' : b.horn ? 'Auf die andere Hornseite wechseln.' : 'Ventile 2+4 nehmen, falls vorhanden.']);
    if (b.horn) out.push(['Rechte Hand', 'verändert die Tonhöhe stärker als jeder Zug', 'Weiter schließen macht tiefer, weiter öffnen macht höher. Immer mit derselben Handhaltung stimmen.']);
    if (b.four) out.push(['Ganz tiefe Töne mit 4. Ventil', 'meist zu hoch, weil die Bögen für den längeren Rohrweg zu kurz sind', '5. Ventil hinzunehmen oder den 4. und 1. Bogen ziehen.']);
    out.push(['Dämpfer', 'hebt die Tonhöhe meist an', 'Mit Dämpfer neu stimmen.'], ['Wärme', 'rechnerisch rund 3 Cent höher je Grad wärmerer Luft im Instrument', 'Erst warm spielen, dann stimmen.']); return out;
  }
  const s = WOOD[id]; if (!s) return id === 'gesang' ? [['Lange Töne', 'sinken häufig ab, wenn die Atemstütze nachlässt', 'Kürzere Phrasen, Atmung vorher planen, Ton innerlich weiterwachsen lassen.'], ['Abwärtsschritte', 'werden oft zu groß', 'Abwärts bewusst kleine Schritte singen und mit dem Referenzton prüfen.']] : [];
  return [...s.spots.map((x) => [spotName(x, nm), x.dir > 0 ? 'meist zu hoch' : x.dir < 0 ? 'meist zu tief' : 'je nach Instrument verschieden', x.fix[x.dir || 1].map((t) => t.replace('{mm}', '1')).join(' ')]), ['Lautstärke', s.loud > 0 ? 'laut wird höher, leise wird tiefer' : 'laut wird tiefer, leise wird höher', s.loud > 0 ? 'Laut den Luftstrahl tiefer richten, leise höher.' : 'Laut den Ansatz stützen, leise den Druck auf das Blatt verringern.'], ['Wärme', 'rechnerisch rund 3 Cent höher je Grad wärmerer Luft im Instrument', 'Erst warm spielen, dann stimmen.']];
}

const mm = (x) => { const r = x < 10 ? Math.max(0.5, Math.round(x * 2) / 2) : Math.round(x); return String(r).replace('.', ','); };
const ct = (x) => `${Math.round(Math.abs(x))} Cent ${x > 0 ? 'zu hoch' : 'zu tief'}`;
const half = 'Der Weg ist aus der Rohrlänge berechnet. Beginne mit der Hälfte, spiele den Ton erneut und stelle dann nach.';

/**
 * @param {string} id Profilkennung (Grundprofil)
 * @param {{m,w,c,db,dur,drift,sp,t}[]} data Messungen: Cent-Abweichung, Pegel, Dauer (s), Drift Ende minus Anfang, Schwankung, Zeit (s)
 * @returns {{n, notes, base, findings:{key,title,why,fix:string[],x}[], missing:string|null}}
 */
export function analyse(id, data, { name = (m) => String(m) } = {}) {
  const D = data.filter((d) => Math.abs(d.c) <= 49); const by = new Map(); for (const d of D) (by.get(d.m) || by.set(d.m, []).get(d.m)).push(d);
  const notes = [...by].map(([m, l]) => ({ m, w: l[0].w, n: l.length, c: med(l.map((x) => x.c)), info: brassNote(id, m) })).sort((a, b) => a.m - b.m); const F = [];
  const res = { n: D.length, notes, findings: F, base: null, missing: null }; if (D.length < 6 || notes.length < 3) { res.missing = `Bisher ${D.length} Messungen auf ${notes.length} Tonhöhen. Für eine Aussage brauche ich mindestens 6 Messungen auf 3 Tonhöhen, besser jeden Ton zweimal.`; return res; }
  const B = BRASS[id]; const W = WOOD[id]; const names = (l) => l.map((x) => name(x.m)).join(', '); const covered = new Set(); const push = (f) => F.push(f);
  let base = med(notes.map((x) => x.c));
  if (B) {
    const odd = (x) => x.info.h === 5 || x.info.h === 10; const rest = (x) => x.c; const plain = (l) => { const k = l.filter((x) => !odd(x)); return k.length ? k : l; }; const usable = notes.filter((x) => x.info); const L0 = B.horn ? usable.filter((x) => x.info.side === 'B') : usable; const ref = L0.length >= 2 ? L0 : usable;
    const open = ref.filter((x) => x.info.d === 0 && x.info.h !== 5 && x.info.h !== 1); if (open.length >= 2) base = med(open.map(rest)); else if (usable.length) base = med(plain(usable).map(rest));
    main(open.length >= 2 ? `gemessen an den Tönen ${B.slide ? 'der 1. Position' : 'ohne Ventil'} (${names(open)})` : 'Mittel aller gemessenen Töne', slideMm(ref[0]?.info.f0 ?? B.f0, 0, base), B.main);
    if (B.horn) { const fo = usable.filter((x) => x.info.side === 'F' && x.info.d === 0 && x.info.h !== 5); const v = fo.length >= 2 && L0.length >= 2 ? med(fo.map(rest)) - base : 0; if (Math.abs(v) >= 6) push({ key: 'fseite', x: v, title: `F-Seite gegenüber der B-Seite ${ct(v)}`, why: `Leere Töne der F-Seite: ${names(fo)}.`, fix: [`F-Stimmzug ${mm(slideMm(29, 0, v))} mm ${v > 0 ? 'herausziehen' : 'hineinschieben'}, erst danach die Ventilbögen einstellen. ${half}`, 'Rechte Hand dabei unverändert halten.'] }); }
    const sides = B.horn ? ['B', 'F'] : [undefined];
    for (const side of sides) for (let d = 1; d <= 11; d++) {
      const all = usable.filter((x) => (d < 7 ? x.info.d === d : d === 7 && x.info.d >= 7) && x.info.side === side); const g = all.filter((x) => !odd(x)); const cnt = g.reduce((a, x) => a + x.n, 0); if (!g.length || cnt < 2) continue; const sideOpen = usable.filter((x) => x.info.side === side && x.info.d === 0 && x.info.h !== 5); const zero = B.horn && sideOpen.length ? med(sideOpen.map(rest)) : base;
      const v = med(g.map(rest)) - zero; if (Math.abs(v) < 6) continue; all.forEach((x) => covered.add(x.m)); const f0 = g[0].info.f0; const way = mm(slideMm(f0, Math.min(d, 6), v)); const dir = v > 0 ? 'herausziehen' : 'hineinschieben'; const sfx = side ? ` (${side}-Seite)` : ''; let title; const fix = [];
      if (B.slide) { title = `${d + 1}. Position ${ct(v)}`; fix.push(`Zug auf dieser Position ${way} mm ${v > 0 ? 'weiter hinausschieben' : 'weiter einziehen'}. ${half}`, 'Position mit dem Referenzton ohne Blick auf den Zug wiederfinden und fünfmal sauber treffen.'); if (d === 6 && v > 0) fix.push('Reicht der Arm nicht, mit Quartventil auf der 2. Position spielen, falls vorhanden.'); } else if (d >= 7) { title = `Tiefe Töne mit 4. Ventil ${ct(v)}`; fix.push(v > 0 ? 'Weiteres Ventil mit langem Bogen hinzunehmen (zum Beispiel das 5.) oder den 1. Bogen beim Spielen ziehen.' : 'Ventil mit langem Bogen weglassen oder den 4. Bogen etwas hineinschieben.', `Rechnerisch fehlt am Bogen ein Weg von ${mm(slideMm(f0, 8, v))} mm.`); } else {
        title = `${VALVES[d]}${sfx} ${ct(v)}`; const th = VALVE_THEORY[d];
        if (d === 1 || d === 2) { fix.push(`Stimmzug am ${d === 1 ? '2.' : '1.'} Ventil${sfx} ${way} mm ${dir}. ${half}`); if (v < 0) fix.push('Ist der Bogen schon ganz drin, den Hauptstimmzug etwas hineinschieben und die leeren Töne mit dem Ansatz ausgleichen oder den Bogen in der Werkstatt kürzen lassen.'); fix.push('Danach alle Kombinationen mit diesem Ventil neu prüfen, sie ändern sich mit.'); }
        if (d === 3) { fix.push(v > 0 ? '3. Ventil allein statt 1+2 probieren.' : '1+2 statt 3 beibehalten.', `Oder die Bögen 1 und 2${sfx} je ${mm(slideMm(f0, 3, v) / 2)} mm ${dir}. Einzeltöne mit 1 und 2 werden dadurch ${v > 0 ? 'tiefer' : 'höher'}. ${half}`); }
        if (d === 4) fix.push(`Stimmzug am 3. Ventil${sfx} ${way} mm ${dir}. Dieser Bogen wird fast nur in Kombinationen gebraucht. ${half}`);
        if (d === 5 || d === 6) { if (B.kick) fix.push(v > 0 ? `Beweglichen 3. Zug beim Spielen ${way} mm ausfahren.` : `3. Zug beim Spielen ${way} mm weniger ausfahren.`); else if (B.horn) fix.push('Denselben Ton auf der anderen Hornseite mit weniger Ventilen greifen.', v > 0 ? 'Rechte Hand etwas weiter schließen.' : 'Rechte Hand etwas weiter öffnen.'); else fix.push(v > 0 ? `${d === 5 ? '4. Ventil statt 1+3' : 'Ventile 2+4 statt 1+2+3'}, falls dein Instrument ein 4. Ventil hat.` : `${d === 5 ? '1+3 statt 4. Ventil' : '1+2+3 statt 2+4'} probieren.`, `Sonst den Bogen des benutzten Ventils (3. oder 4.) ${way} mm ${dir}. ${half}`); }
        if (th > 5 && v > 0) fix.push(`Zur Einordnung: Diese Kombination ist rechnerisch bis ${Math.round(th)} Cent zu hoch, weil sich die kurzen Einzelbögen nicht ganz addieren.`);
      }
      push({ key: 'v' + d + (side || ''), x: v, title, why: `${cnt} Messungen auf ${names(g)}, verglichen mit den leeren Tönen.`, fix });
    }
    // Naturtonlagen, nachdem die Ventilabweichungen abgezogen sind
    const same = (x) => usable.filter((y) => y.info.d === x.info.d && y.info.side === x.info.side && y.info.h !== x.info.h && !odd(y)); for (const h of [5, 6, 3, 8, 9, 12, 2]) { const g = usable.filter((x) => x.info.h === h); const cnt = g.reduce((a, x) => a + x.n, 0); if (g.length < 2 || cnt < 3) continue; const v = med(g.map((x) => x.c - (same(x).length ? med(same(x).map(rest)) : base))); if (Math.abs(v) < 8) continue; g.forEach((x) => covered.add(x.m)); push({ key: 'h' + h, x: v, title: `${h}. Naturton ${ct(v)}`, why: `Betrifft ${names(g)}.${h === 5 || h === 10 ? ' Dieser Naturton liegt von Natur aus 14 Cent zu tief.' : h === 6 ? ' Dieser Naturton ist bei vielen Instrumenten zu hoch.' : ''}`, fix: B.slide ? [`Auf diesem Naturton den Zug ${mm(slideMm(B.f0, 1, v))} mm ${v > 0 ? 'weiter hinausschieben' : 'weiter einziehen'} als gewohnt.${v < 0 ? ' Auf der 1. Position geht das nicht, dort hilft nur der Ansatz oder eine Ersatzposition.' : ''}`] : [v > 0 ? 'Ansatz lockern, Unterkiefer senken, Vokal „o“ denken und mehr Luft geben.' : 'Mundwinkel fester, Vokal „i“ denken und die Luft schneller führen.', 'Ersatzgriff über den nächsten Naturton probieren, zum Beispiel 1+2 statt leer oder 3 statt 1+2.', ...(B.horn ? [v > 0 ? 'Rechte Hand etwas weiter schließen.' : 'Rechte Hand etwas weiter öffnen.'] : [])] }); }
  } else if (W) {
    const mmPer = W.len ? med(notes.map((x) => W.len(x.w, x.m) * (Math.abs(2 ** (base / 1200) - 1)))) : 0; main('Mittel aller gemessenen Töne', mmPer, W.part);
    for (const s of W.spots) { const g = notes.filter((x) => s.w.includes(x.w)); const cnt = g.reduce((a, x) => a + x.n, 0); const others = notes.filter((x) => !s.w.includes(x.w)); if (!g.length || cnt < 2 || others.length < 2) continue; const v = med(g.map((x) => x.c)) - med(others.map((x) => x.c)); if (Math.abs(v) < 6) continue; g.forEach((x) => covered.add(x.m)); const sg = v > 0 ? 1 : -1; const way = W.len ? Math.min(W.max, W.len(g[0].w, g[0].m) * (2 ** (Math.abs(v) / 1200) - 1)) : 1; push({ key: s.name, x: v, title: `${spotName(s, (w) => name(w + g[0].m - g[0].w))}: ${ct(v)}`, why: `${cnt} Messungen auf ${names(g)}, verglichen mit den übrigen Tönen.${s.dir === sg ? ' Das ist eine bekannte Eigenheit dieses Instruments.' : s.dir ? ' Üblich wäre die andere Richtung. Prüfe zuerst Dichtheit, Blatt oder Rohr.' : ''}`, fix: s.fix[sg].map((t) => t.replace('{mm}', mm(way))) }); }
  } else main('Mittel aller gemessenen Töne', 0, null);
  res.base = base;
  function main(why, way, part) {
    if (Math.abs(base) < 5) return; const up = base > 0; let fix;
    if (B) fix = [`${part} ${mm(way)} mm ${up ? 'herausziehen' : 'hineinschieben'}. ${half}`, ...(up ? [] : ['Ist der Zug ganz drin, erst warm spielen. Bleibt es zu tief, Mundstück und Ansatz prüfen.'])];
    else if (part) { const m2 = Math.min(way, W.max); fix = [`${part} ${mm(m2)} mm ${up ? 'herausziehen' : 'hineinschieben'}. ${half}`]; if (way > W.max) fix.push(up ? `Rechnerisch wären ${mm(way)} mm nötig. So weit gezogen verstimmen sich die Töne untereinander, deshalb nur bis etwa ${W.max} mm und den Rest mit einer längeren Birne, dem Mundstück oder dem Ansatz lösen.`.replace('einer längeren Birne, ', id === 'klarinette' ? 'einer längeren Birne, ' : '') : 'Reicht der Weg nicht, warm spielen und Blatt oder Ansatz prüfen.'); if (id === 'altsax' || id === 'tenorsax') fix.push('Beim Saxophon wirkt das Mundstück durch das enge Rohrende oft stärker als berechnet.'); } else if (id === 'oboe') fix = up ? ['Rohr ganz eingesteckt lassen, Kiefer senken und mehr Rohr außerhalb der Lippen lassen.', 'Bleibt es zu hoch, ein etwas längeres Rohr verwenden. Nur zur Not das Rohr höchstens 1 mm herausziehen.'] : ['Rohr ganz einstecken, etwas weiter in den Mund nehmen.', 'Bleibt es zu tief, ist das Rohr zu lang oder zu offen: kürzeres oder leichteres Rohr probieren.'];
    else if (id === 'fagott') fix = up ? ['Kiefer senken, Vokal „o“, Rohr weicher fassen.', 'Einen längeren S-Bogen probieren (höhere Nummer). Den S-Bogen nicht zum Stimmen herausziehen.'] : ['Mehr Luftstütze und Ansatz rundum schließen.', 'Einen kürzeren S-Bogen probieren (niedrigere Nummer).'];
    else if (id === 'gesang') fix = [up ? 'Druck verringern, Kehle entspannen und den Ton mit dem Referenzton vergleichen.' : 'Mehr Atemstütze, Vokal heller formen und den Ton mit dem Referenzton vergleichen.']; else fix = [up ? 'Grundstimmung des Instruments tiefer stellen.' : 'Grundstimmung des Instruments höher stellen.', 'Prüfe auch, ob der eingestellte Kammerton stimmt.'];
    push({ key: 'grund', x: base, title: `Grundstimmung ${ct(base)}`, why: `${why[0].toUpperCase()}${why.slice(1)}.`, fix });
  }
  // Allgemeine Muster: jede Messung gegen den Mittelwert ihres eigenen Tons
  const own = new Map(notes.map((x) => [x.m, x.c])); const R2 = D.map((d) => ({ ...d, r: d.c - own.get(d.m) })); const long = D.filter((d) => d.dur >= 1.5);
  if (long.length >= 3) { const v = med(long.map((d) => d.drift)); if (Math.abs(v) >= 6) push({ key: 'drift', x: v, title: `Lange Töne ${v > 0 ? 'steigen' : 'sinken'} um ${Math.round(Math.abs(v))} Cent`, why: `${long.length} Töne ab 1,5 Sekunden, Anfang und Ende verglichen.`, fix: v > 0 ? ['Zum Tonende den Ansatz nicht fester machen. Unterkiefer locker lassen und den Luftdruck gleich halten.', 'Übung: 8 Schläge aushalten, dabei auf die Verlaufslinie sehen und den Vokal „o“ halten.'] : ['Luft bis zum Ende stützen, Mundwinkel halten und rechtzeitig vor dem Ton atmen.', 'Übung: erst 4, dann 6, dann 8 Schläge aushalten, solange die Verlaufslinie im grünen Bereich bleibt.'] }); }
  const lo = R2.filter((d) => d.dur >= 1.5).map((d) => d.r); const sh = R2.filter((d) => d.dur < 0.9).map((d) => d.r); if (lo.length >= 4 && sh.length >= 4) { const v = med(lo) - med(sh); if (Math.abs(v) >= 6) push({ key: 'lang', x: v, title: `Lange Töne liegen ${Math.round(Math.abs(v))} Cent ${v > 0 ? 'höher' : 'tiefer'} als kurze`, why: `${lo.length} lange und ${sh.length} kurze Töne auf gleichen Tonhöhen verglichen.`, fix: v > 0 ? ['Bei langen Tönen spannst du an. Ansatz wie beim kurzen Ton lassen und nur die Luft weiterführen.', 'Übung: kurz, kurz, lang auf demselben Ton spielen.'] : ['Kurze Töne werden angestoßen und zu hoch. Zunge leichter ansetzen, Luft schon vor dem Ton führen.', 'Übung: lang, kurz, kurz auf demselben Ton spielen.'] }); }
  const dbs = R2.map((d) => d.db); const range = Math.max(...dbs) - Math.min(...dbs); if (R2.length >= 10 && range >= 8) { const md = mean(dbs); const mr = mean(R2.map((d) => d.r)); let a = 0; let b = 0; let c = 0; for (const d of R2) { a += (d.db - md) * (d.r - mr); b += (d.db - md) ** 2; c += (d.r - mr) ** 2; } const k = (a / b) * 10; const r = a / Math.sqrt(b * c + 1e-9); if (Math.abs(k) >= 5 && Math.abs(r) > 0.5) push({ key: 'laut', x: k, title: `Laut gespielt wird es ${k > 0 ? 'höher' : 'tiefer'}`, why: `Rund ${Math.round(Math.abs(k))} Cent je 10 Dezibel, gemessen auf gleichen Tonhöhen.`, fix: id === 'floete' ? ['Laut: Luftstrahl tiefer richten und Mundloch etwas mehr abdecken. Leise: Strahl höher richten und Lippenöffnung kleiner machen.'] : k > 0 ? ['Laut: Kiefer locker lassen, Mundraum öffnen und mit mehr Luftmenge statt mehr Druck spielen.', 'Leise: Luftgeschwindigkeit halten und den Ansatz nicht öffnen.'] : ['Laut: Ansatz rundum stützen und nicht nachgeben.', 'Leise: Druck auf Blatt, Rohr oder Mundstück verringern und die Luft weiterführen.', 'Übung: Schwellton über 8 Schläge mit Blick auf die Verlaufslinie.'] }); }
  const ts = R2.map((d) => d.t); const span = Math.max(...ts) - Math.min(...ts); if (R2.length >= 12 && span > 120 && span < 5400) { const s = [...R2].sort((a, b) => a.t - b.t); const k = Math.floor(s.length / 3); const v = med(s.slice(-k).map((d) => d.r)) - med(s.slice(0, k).map((d) => d.r)); if (Math.abs(v) >= 6) push({ key: 'zeit', x: v, title: `Im Verlauf der Messung ${v > 0 ? 'gestiegen' : 'gesunken'} um ${Math.round(Math.abs(v))} Cent`, why: `Erstes und letztes Drittel über ${Math.round(span / 60)} Minuten verglichen.`, fix: v > 0 ? ['Das Instrument war vermutlich noch kalt. Erst etwa 10 Minuten warm spielen, dann stimmen und die Messung neu beginnen.', 'Rechnerisch macht 1 Grad wärmere Luft im Instrument rund 3 Cent aus.'] : ['Hinweis auf Ermüdung: Pause machen, danach einen Ton vom Anfang wiederholen.', 'Bei Kälte oder Pausen kühlt das Instrument ab. Vor dem Weiterspielen warme Luft durchblasen.'] }); }
  const wob = med(D.filter((d) => d.dur >= 0.8).map((d) => d.sp)); if (wob >= 9) push({ key: 'unruhe', x: 0, title: `Tonhöhe schwankt um rund ${Math.round(wob)} Cent`, why: 'Mittlere Schwankung innerhalb eines Tons. Vibrato zählt hier mit.', fix: ['Lange Töne ohne Vibrato mit gleichmäßiger Luft üben, zuerst mezzoforte.', 'Bei Blasinstrumenten auf undichte Klappen oder Ventile und auf Wasser im Instrument achten.'] });
  const free = notes.filter((x) => !covered.has(x.m)); const third = Math.max(2, Math.floor(free.length / 3)); const loN = free.slice(0, third); const hiN = free.slice(-third); if (free.length >= 6 && hiN[0].m - loN[loN.length - 1].m >= 5) { const v = med(hiN.map((x) => x.c)) - med(loN.map((x) => x.c)); if (Math.abs(v) >= 10) push({ key: 'lage', x: v, title: v > 0 ? `Hohe Lage ${Math.round(v)} Cent höher als tiefe Lage` : `Hohe Lage ${Math.round(-v)} Cent tiefer als tiefe Lage`, why: `${names(loN)} gegen ${names(hiN)}.`, fix: v > 0 ? ['Oben weniger drücken: Kiefer locker, Vokal „o“, schnelle Luft statt mehr Kraft.', 'Unten Luftgeschwindigkeit halten, damit die Töne nicht absinken.', ...(id === 'floete' ? ['Stimmkork prüfen: Der Putzstock soll mit der Markierung mittig im Mundloch stehen.'] : [])] : ['Oben fehlt Stütze: Luft schneller führen, Vokal „i“.', 'Unten Kiefer senken und Ansatz lockern.'] }); }
  for (const x of notes) { const v = x.c - base; if (x.n >= 2 && Math.abs(v) >= 12 && !covered.has(x.m)) push({ key: 'n' + x.m, x: v, title: `Einzelton ${name(x.m)} ${ct(v)}`, why: `${x.n} Messungen, verglichen mit der Grundstimmung.`, fix: B ? [v > 0 ? 'Ansatz lockern und einen Ersatzgriff mit längerem Rohrweg probieren.' : 'Ansatz festigen und einen Ersatzgriff mit kürzerem Rohrweg probieren.'] : W ? [v > 0 ? 'Vokal „o“, Kiefer senken und zusätzliche Finger zum Abschatten probieren.' : 'Vokal „i“, mehr Luft und einen Ersatzgriff probieren.', 'Bleibt der Ton auffällig, Polster und Klappenhöhe an dieser Stelle prüfen lassen.'] : ['Diesen Ton mit dem Referenzton vergleichen und nachstimmen.'] }); }
  const first = F.findIndex((f) => f.key === 'grund'); const g = first >= 0 ? F.splice(first, 1) : []; F.sort((a, b) => Math.abs(b.x) - Math.abs(a.x)); F.unshift(...g);
  if (B && !B.slide) { const have = new Set(notes.map((x) => x.info?.d)); const miss = [0, 1, 2, 3, 4].filter((d) => !have.has(d)); if (miss.length) res.missing = `Noch nicht gemessen: ${miss.map((d) => VALVES[d]).join(', ')}.`; } return res;
}

/** Sammelt aus laufenden Messwerten einzelne Töne. */
export class NoteCollector {
  constructor(on) { this.on = on; this.a = []; }
  push(t, m, db, target) { const L = this.a[this.a.length - 1]; if (L && (t - L.t > 0.2 || L.target !== target || Math.abs(m - L.m) > 0.6)) this.end(); if (!this.a.length || t > this.a[this.a.length - 1].t) this.a.push({ t, m, db, target }); }
  end() {
    const a = this.a; this.a = []; if (a.length < 7) return; const dur = a[a.length - 1].t - a[0].t; if (dur < 0.4) return; const b = a.filter((x) => x.t - a[0].t > 0.12 && a[a.length - 1].t - x.t > 0.06); if (b.length < 5) return; const c = b.map((x) => (x.m - x.target) * 100); const k = Math.max(2, Math.floor(c.length / 4)); const m = med(c);
    this.on({ m: a[0].target, c: m, db: med(b.map((x) => x.db)), dur, drift: med(c.slice(-k)) - med(c.slice(0, k)), sp: 1.48 * med(c.map((x) => Math.abs(x - m))) * 1.4, t: a[0].t });
  }
}
/** Reine Stimmung: Abweichung in Cent von der gleichstufigen je Stufe über dem Grundton */
export const JUST = [0, 12, 4, 16, -14, -2, -10, 2, 14, -16, -4, -12];
