// Sprüche und Witze, eigens für das Übetool geschrieben. inst: Kennungen aus practice/profiles.js, leer = für alle
export const SAYINGS = [
  'Heute geübt, morgen geglänzt.', 'Langsam geübt ist schnell gekonnt.', 'Jeder Ton zählt. Auch der schiefe, der dir gezeigt hat, wo es klemmt.', 'Du hast angefangen. Das ist die schwerste Stelle in jedem Stück.',
  'Ein kleiner Schritt für dich, ein großer für deine Finger.', 'Wer übt, hört mehr. Auch die Nachbarn.', 'Dranbleiben klingt gut.', 'Deine Ohren haben heute etwas gelernt.',
  'Stark! Diese Stelle hat jetzt Respekt vor dir.', 'Fortschritt ist leise. Außer am Schlagzeug.', 'Zehn gute Minuten schlagen eine lustlose Stunde.', 'Das war Arbeit. Es klingt nur nicht mehr so.',
];
export const JOKES = [
  { id: 'a1', t: 'Warum ist die ganze Note so entspannt? Sie hat den ganzen Takt frei.' },
  { id: 'a2', t: 'Das Metronom und ich haben uns gestritten. Es bestand auf seinem Standpunkt. Sechzigmal in der Minute.' },
  { id: 'a3', t: '„Spielst du vom Blatt?“ „Nein, vom Notenständer. Das Blatt fällt immer runter.“' },
  { id: 'a4', t: 'Was macht eine Pause, wenn sie Urlaub hat? Sie klingt endlich mal.' },
  { id: 'a5', t: 'Der Dirigent sagt: „Bitte ab Buchstabe B.“ Fragt jemand hinten: „Mit oder ohne Auftakt?“ „Mit Noten wäre schon schön.“' },
  { id: 'a6', t: 'Warum gehen Musiker so gern wandern? Endlich eine Tonleiter ohne Vorzeichen.' },
  { id: 'b1', inst: ['bratsche'], t: 'Warum lächelt die Bratsche immer? Sie kennt die Mittelstimme und verrät nichts.' },
  { id: 't1', inst: ['tuba'], t: 'Warum braucht die Tuba im Bus zwei Plätze? Einen für sich und einen für ihren Klang.' },
  { id: 't2', inst: ['tuba'], t: 'Tubist beim Arzt: „Einmal tief einatmen, bitte.“ Danach mussten sie die Vorhänge wieder aufhängen.' },
  { id: 'k1', inst: ['klarinette'], t: 'Die Klarinette hat gequietscht. Offiziell war es ein Gruß an die Enten.' },
  { id: 'h1', inst: ['horn'], t: 'Warum schaut das Horn nach hinten? Es will sehen, wo der Ton geblieben ist.' },
  { id: 'o1', inst: ['oboe'], t: 'Eine Oboistin hat das perfekte Rohr gefunden. Es war Dienstag, zehn nach drei. Um elf nach drei war es vorbei.' },
  { id: 'p1', inst: ['posaune', 'tenorhorn'], t: 'Warum sitzt vor der Posaune niemand gern? Dort herrscht reger Zugverkehr.' },
  { id: 'tr1', inst: ['trompete'], t: 'Die Trompete hat heute mit Dämpfer geübt. Die Nachbarn haben applaudiert. Auch mit Dämpfer.' },
  { id: 's1', inst: ['schlagzeug'], t: 'Das Schlagzeug hat heute leise geübt. Man hörte es nur noch bis zum Bahnhof.' },
  { id: 'kl1', inst: ['klavier'], t: 'Das Klavier hat 88 Tasten. Die Katze trifft sie alle.' },
  { id: 'g1', inst: ['gesang'], t: 'Sängerin zum Pianisten: „Du bist zu schnell.“ „Ich habe noch gar nicht angefangen.“ „Eben!“' },
  { id: 'f1', inst: ['fagott'], t: 'Das Fagott wurde für ein Möbelstück gehalten. Es nahm das als Kompliment: gut gebaut und im Tiefen zu Hause.' },
];
/** Allgemeine Witze und die zu allen Instrumenten; eigene Instrumente kommen doppelt so oft vor */
export const jokePool = (mine = []) => JOKES.flatMap((j) => (j.inst?.some((i) => mine.includes(i)) ? [j.id, j.id] : [j.id]));
