import { writeFileSync } from 'node:fs'; import { pieces } from '../tests/fixtures/pieces.mjs'; import { exportMusicXml } from '../app/js/core/musicxml.js';
for (const [k, f] of Object.entries(pieces)) writeFileSync(`${process.argv[2]}/${k}.musicxml`, exportMusicXml(f()));
