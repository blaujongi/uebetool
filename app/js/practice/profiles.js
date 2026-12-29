// Instrumentenprofile. tr: notiert → klingend in Halbtönen. Neue Instrumente lassen sich hier und in der App ergänzen.
const G = { s: 'G', l: 2 }; const F = { s: 'F', l: 4 };
export const PROFILES = {
  tuba: { name: 'F-Tuba', tr: 0, clef: F, fmin: 27, fmax: 500, range: [24, 65], test: { tief: [29, 34], mittel: [41, 46], hoch: [53, 57] }, sound: 'tuba', gain: 1.25, info: 'Bassschlüssel klingend notiert', checked: ['Töne', 'Einsatz', 'Dauer'] },
  klarinette: { name: 'Klarinette in B', tr: -2, clef: G, fmin: 130, fmax: 2100, range: [50, 91], test: { tief: [53, 58], mittel: [62, 67], hoch: [74, 79] }, sound: 'klarinette', gain: 1.5, info: 'klingt eine große Sekunde tiefer als notiert', checked: ['Töne', 'Einsatz', 'Dauer'] },
  horn: { name: 'Waldhorn in F', tr: -7, clef: G, fmin: 60, fmax: 900, range: [34, 77], test: { tief: [41, 48], mittel: [53, 60], hoch: [65, 69] }, sound: 'horn', gain: 1.25, info: 'klingt eine Quinte tiefer als notiert', checked: ['Töne', 'Einsatz', 'Dauer'] },
  oboe: { name: 'Oboe', tr: 0, clef: G, fmin: 200, fmax: 2000, range: [58, 91], test: { tief: [60, 64], mittel: [69, 74], hoch: [77, 81] }, sound: 'oboe', gain: 1.2, info: 'klingt wie notiert', checked: ['Töne', 'Einsatz', 'Dauer'] },
  gesang: { name: 'Gesang', tr: 0, clef: G, fmin: 65, fmax: 1200, range: [40, 84], test: { tief: [48, 52], mittel: [57, 62], hoch: [65, 69] }, sound: 'chor-alt-a', rel: 0.16, gain: 1.2, info: 'klingt wie notiert; für Männerstimme im Violinschlüssel −1 Oktave einstellen', dip: 7, vib: true },
  klavier: { name: 'Klavier', tr: 0, clef: G, staves: 2, clefs: [G, F], fmin: 27, fmax: 4200, range: [21, 108], test: { tief: [36, 43], mittel: [55, 60], hoch: [72, 79] }, sound: 'klavier', gain: 1.1, poly: true, midi: true, decay: true, info: 'Akkorde sicher über MIDI; Mikrofon mehrstimmig nur eingeschränkt' },
  gitarre: { name: 'Gitarre', tr: -12, clef: G, fmin: 75, fmax: 1100, range: [40, 81], test: { tief: [40, 45], mittel: [50, 55], hoch: [67, 72] }, gain: 1.7, decay: true, info: 'klingt eine Oktave tiefer als notiert' },
  schlagzeug: { name: 'Schlagzeug (ohne Tonhöhe)', tr: 0, clef: { s: 'P', l: 3 }, pitched: false, fmin: 100, fmax: 4000, range: [0, 127], sound: 'snare', gain: 1, midi: true, info: 'Bewertung nur Rhythmus' },
  floete: { name: 'Querflöte', tr: 0, clef: G, fmin: 230, fmax: 2600, range: [60, 98], test: { tief: [62, 67], mittel: [72, 76], hoch: [81, 86] }, sound: 'floete', gain: 1.2, info: 'klingt wie notiert' },
  trompete: { name: 'Trompete in B', tr: -2, clef: G, fmin: 140, fmax: 1500, range: [52, 84], test: { tief: [55, 58], mittel: [62, 65], hoch: [70, 74] }, sound: 'trompete', gain: 1.5, info: 'klingt eine große Sekunde tiefer als notiert' },
  posaune: { name: 'Posaune / Bariton (Bassschlüssel)', tr: 0, clef: F, fmin: 45, fmax: 800, range: [34, 72], test: { tief: [41, 46], mittel: [50, 53], hoch: [58, 62] }, sound: 'posaune', gain: 1.1, info: 'klingt wie notiert' },
  tenorhorn: { name: 'Tenorhorn / Bariton in B (Violinschlüssel)', tr: -14, clef: G, fmin: 45, fmax: 800, range: [34, 72], test: { tief: [41, 46], mittel: [50, 53], hoch: [58, 62] }, sound: 'posaune', gain: 1.1, info: 'klingt eine große None tiefer als notiert' },
  fagott: { name: 'Fagott', tr: 0, clef: F, fmin: 45, fmax: 800, range: [34, 74], test: { tief: [36, 41], mittel: [48, 53], hoch: [60, 64] }, sound: 'fagott', gain: 1.1, info: 'klingt wie notiert' },
  tenorsax: { name: 'Tenorsaxophon in B', tr: -14, clef: G, fmin: 90, fmax: 1200, range: [44, 80], test: { tief: [46, 51], mittel: [56, 61], hoch: [68, 73] }, sound: 'saxophon', gain: 1.1, info: 'klingt eine große None tiefer als notiert' },
  altsax: { name: 'Altsaxophon in Es', tr: -9, clef: G, fmin: 120, fmax: 1500, range: [49, 85], test: { tief: [51, 56], mittel: [61, 66], hoch: [73, 78] }, sound: 'saxophon', gain: 1.1, info: 'klingt eine große Sexte tiefer als notiert' },
};
for (const p of Object.values(PROFILES)) p.pitched ??= true;
/** Gesang in der passenden Stimmlage: kind sopran | alt | tenor | bass, vowel a | u. Eigene Aufnahmen und der einfache Klang haben Vorrang. */
export const sung = (p, kind, vowel = 'a') => (p.sound?.startsWith('chor-') && p.source !== 'synth' && !(p.source === 'eigen' && p.own?.length) ? { ...p, id: `${p.id}-${kind}`, sound: `chor-${kind}-${vowel}` } : p);
/** Stimmlage nach mittlerer Tonhöhe */
export const voiceKind = (midi) => (midi >= 69 ? 'sopran' : midi >= 62 ? 'alt' : midi >= 55 ? 'tenor' : 'bass');
