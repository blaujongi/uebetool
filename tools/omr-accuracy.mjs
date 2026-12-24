// Vergleicht erkannte Seiten mit der bekannten Vorlage: node tools/omr-accuracy.mjs <ordner>
import { readFileSync } from 'node:fs'; import { pieces } from '../tests/fixtures/pieces.mjs'; import { importMusicXml } from '../app/js/core/musicxml.js'; import { buildTimeline } from '../app/js/core/timeline.js'; import { PPQ, checkMeasures } from '../app/js/core/model.js';
for (const [k, f] of Object.entries(pieces)) {
  const a = f(); const b = importMusicXml(readFileSync(`${process.argv[2]}/${k}.musicxml`, 'utf8')); b.parts[0].tr = a.parts[0].tr;
  const sig = (s) => s.parts.length ? buildTimeline(s).notes.map((n) => [n.bar + 1, (n.on - buildTimeline(s).bars[n.bar].start) / PPQ, n.dur / PPQ, n.midis.slice().sort().join('+'), n.art + (n.accent ? '!' : '')].join(' ')) : [];
  const x = sig(a), y = sig(b); const pt = (l) => l.map((s) => s.split(' ').slice(0, 4).join(' ')); const ok = pt(x).filter((s) => pt(y).includes(s)).length;
  console.log(`${k}: ${ok}/${x.length} Töne exakt (Lage, Dauer, Klang), Artikulation ${x.filter((s) => y.includes(s)).length}/${x.length}; Takte ${b.measures.length}/${a.measures.length}; Tonart ${b.parts[0].m[0].key}/${a.parts[0].m[0].key}; Taktart ${JSON.stringify(b.measures[0].time)}; Clef ${JSON.stringify(b.parts[0].clefs)}; Auftakt ${!!b.measures[0].pickup}`);
  console.log('   fehlt:', x.filter((s) => !y.includes(s)).join(' ; ')); console.log('   mehr :', y.filter((s) => !x.includes(s)).join(' ; ')); console.log('   Prüfung:', checkMeasures(b).map((c) => c.mi + 1 + ' ' + c.why).join('; '), b.measures.map((m, i) => [i + 1, m.rs && 'rs', m.re && 're', m.volta, m.segno && 'segno', m.coda && 'coda', m.toCoda && 'toCoda', m.jump, m.sys && 'sys'].filter(Boolean).join(',')).join(' '));
}
