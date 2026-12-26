import test from 'node:test'; import assert from 'node:assert/strict'; import { decide, tops } from '../../app/js/barnumbers.js'; import { parseSections } from '../../app/js/core/sections.js'; import { buildTimeline } from '../../app/js/core/timeline.js'; import { exportMusicXml } from '../../app/js/core/musicxml.js'; import { parse } from '../fixtures/pieces.mjs'; import { renumber, openSlurs } from '../../app/js/core/model.js';
test('Taktnummern: Mehrheit der Zeilen, Ausreißer, zu wenig Belege', () => {
  assert.equal(decide([0, 4, 8, 12], [[267], [271], [], [279, 4]]).first, 267); assert.equal(decide([0, 4, 8], [[], [12], [3]]), null); assert.equal(decide([0, 4, 8, 12], [[], [5], [9], [13]]).first, 1); assert.equal(decide([0, 4, 8], [[], [4], [8]], true).pickup, true); assert.equal(decide([0, 4], [[33], []]).first, 33);
  const d = decide([0, 4, 7, 11, 15], [[267], [271], [275], [279], [283]]); assert.equal(d.first, 267); assert.deepEqual(d.off[0], { line: 3, printed: 275, counted: 274 });
});
test('Oberste Zeile je System', () => { const s = [[0, 1, 5], [0, 2, 5], [0, 3, 5], [0, 4, 5]]; assert.deepEqual(tops({ staffs: s, k: 2, rows: [2, 2] }, 2).map((t) => t[1]), [1, 3]); assert.equal(tops({ staffs: s, k: 1, rows: [] }, 1).length, 4); assert.equal(tops({}, 1).length, 0); });
test('Übeabschnitte zählen wie im ganzen Stück', () => {
  const s = parse(Array(22).fill('C4:1').join(' | ')); s.firstNumber = 267; s.firstPage = 7; s.measures[11].bar = 'double'; renumber(s); const r = (t) => { const [x] = parseSections(t, s); return x.error || [x.from, x.to]; };
  assert.deepEqual(r('267-288'), [0, 21]); assert.deepEqual(r('Seite 7'), [0, 21]); assert.match(r('Seite 8'), /7 bis 7/); assert.match(r('C'), /ersten Abschnitt/); s.firstSection = 'C'; assert.deepEqual(r('C'), [0, 11]); assert.deepEqual(r('D'), [12, 21]); assert.match(r('A'), /vorhanden: C, D/); assert.match(r('3-13'), /267 bis 288/);
});
test('Bogen ohne Ende klingt nicht und wird nicht ausgegeben', () => {
  const s = parse('(C4:4 D4:4 (E4:4 F4:4) | G4:4 A4:4 B4:4 C5:4'); const p = s.parts[0]; assert.deepEqual([...openSlurs(p, 0).keys()].map((e) => e.p[0].s), ['C']); const g = buildTimeline(s, { pi: 0 }).notes; assert.deepEqual(g.map((x) => x.art), ['plain', 'plain', 'legato', 'plain', 'plain', 'plain', 'plain', 'plain']); assert.equal(exportMusicXml(s).match(/<slur /g).length, 2);
});
