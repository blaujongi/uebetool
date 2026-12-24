import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, existsSync } from 'node:fs';
import { importMusicXml, exportMusicXml } from '../../app/js/core/musicxml.js'; import { buildTimeline } from '../../app/js/core/timeline.js'; import { checkMeasures } from '../../app/js/core/model.js';
import { pieces } from '../fixtures/pieces.mjs';
const sig = (s, pi = 0) => buildTimeline(s, { pi }).notes.map((n) => [n.on, n.dur, [...n.midis].sort().join('+'), n.art, n.accent].join('|'));
for (const [name, mk] of Object.entries(pieces)) test('MusicXML hin und zurück: ' + name, () => {
  const a = mk(); assert.deepEqual(checkMeasures(a), []); const b = importMusicXml(exportMusicXml(a));
  a.parts.forEach((p, i) => { assert.deepEqual(sig(b, i), sig(a, i)); assert.equal(b.parts[i].tr, p.tr); });
  assert.deepEqual(b.measures.map((m) => [m.n, m.rs, m.re, m.jump, m.segno, m.volta, m.pickup, m.time, m.toCoda, m.coda]), a.measures.map((m) => [m.n, m.rs, m.re, m.jump, m.segno, m.volta, m.pickup, m.time, m.toCoda, m.coda]));
  assert.equal(exportMusicXml(b), exportMusicXml(a));
});
test('homr-Ausgabe (tabi.jpg) lässt sich einlesen', { skip: !existsSync('/tmp/omr/web.musicxml') }, () => {
  const s = importMusicXml(readFileSync('/tmp/omr/web.musicxml', 'utf8')); assert.equal(s.parts[0].staves, 2); assert.deepEqual(s.measures[0].time, { b: 6, bt: 8 }); console.log(checkMeasures(s).map((c) => c.mi + 1 + ' ' + c.why).join(' | '));
});
