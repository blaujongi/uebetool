// Eigens für die Tests geschriebene Übungsstücke (kein fremdes Notenmaterial)
import * as M from '../../app/js/core/model.js'; import { groupTuplets } from '../../app/js/core/musicxml.js';
/** Kurzschrift: "F2:4 A2:8. r:4 (C3:4 D3:4) E3:2~ [C4E4G4]:4 t{C4:8 D4:8 E4:8} >C4:4 'C4:4 _C4:4 8vaC5:4" – Takte mit | */
export function parse(str, { tr = 0, key = 0, time = { b: 4, bt: 4 }, clef = { s: 'G', l: 2 }, name = 'Stimme', title = 'Test' } = {}) {
  const bars = str.split('|').map((b) => {
    const ev = []; let trip = false;
    for (let w of b.trim().split(/\s+/)) {
      if (!w) continue; if (w.startsWith('t{')) { trip = true; w = w.slice(2); } let endT = false; if (w.endsWith('}')) { endT = true; w = w.slice(0, -1); }
      if (w === 'R') { ev.push(M.fullRest()); continue; }
      const o = {}; const art = [];
      for (;;) { if (w[0] === '(') { o.sl = 1; w = w.slice(1); } else if (w[0] === '>') { art.push('accent'); w = w.slice(1); } else if (w[0] === "'") { art.push('staccato'); w = w.slice(1); } else if (w[0] === '_') { art.push('tenuto'); w = w.slice(1); } else if (w.startsWith('8va')) { o.ott = 8; w = w.slice(3); } else break; }
      if (w.endsWith(')')) { o.se = 1; w = w.slice(0, -1); } if (w.endsWith('~')) { o.tie = true; w = w.slice(0, -1); }
      const [, p, b0, d] = /^(.+):(\d+)(\.*)$/.exec(w); const dur = { b: +b0, d: d.length, ...(trip ? { t: { n: 3, m: 2 } } : {}) };
      const ps = p === 'r' ? [] : [...p.replace(/[[\]]/g, '').matchAll(/([A-G])(##|#|bb|b)?(\d)/g)].map((m) => ({ s: m[1], a: { '##': 2, '#': 1, b: -1, bb: -2 }[m[2]] || 0, o: +m[3] }));
      ev.push(M.newEvent({ k: ps.length ? 'n' : 'r', p: ps, dur, ...o, ...(art.length ? { art } : {}) })); if (endT) trip = false;
    } return ev;
  });
  const s = M.newScore(title); s.parts[0] = M.newPart(name, tr, 1, [clef]); s.measures = []; M.addMeasures(s, bars.length, { time });
  bars.forEach((ev, i) => { s.parts[0].m[i].v[0].ev = ev; }); s.parts[0].m[0].key = key; groupTuplets(s); return s;
}
const F = { s: 'F', l: 4 };
export const pieces = {
  tuba: () => { const s = parse("F2:4 A2:8 C3:8 F2:4 r:4 | (Bb2:4. A2:8 G2:4) C2:4 | F1:2~ F1:8 G1:8 A1:8 Bb1:8 | 'C2:4 'C2:4 >D2:4 r:4 | t{F2:8 G2:8 A2:8} Bb2:4 C3:2~ | C3:4 Bb2:16 A2:16 G2:16 F2:16 E2:4 r:4 | F2:2. r:4 | F1:1", { key: -1, clef: F, name: 'Tuba', title: 'Tubastudie' }); s.measures[4].sys = true; return s; },
  klarinette: () => { const s = parse("r:8 G4:8 (C5:8 D5:8) E5:4. D5:8 | (F#5:8 G5:8 A5:8 F#5:8) D5:4 r:4 | 'E5:8 'D5:8 'C5:8 'B4:8 A4:2 | t{(B4:8 C5:8 D5:8} E5:4) C#5:4 D5:4 | G5:2~ G5:8 F#5:8 E5:8 D5:8 | C5:1", { tr: -2, key: 1, name: 'Klarinette in B', title: 'Klarinettenstudie' }); s.measures[0].rs = true; s.measures[2].volta = [1]; s.measures[2].re = 2; s.measures[3].volta = [2]; return s; },
  horn: () => { const s = parse('G4:8 | C5:4. E5:8 D5:8 C5:8 | G4:4. C4:4 E4:8 | (G4:8 A4:8 B4:8) C5:4 r:8 | D5:4.~ D5:4 r:8 | C5:2.', { tr: -7, key: 0, time: { b: 6, bt: 8 }, name: 'Horn in F', title: 'Hornstudie' }); s.measures[0].pickup = true; M.renumber(s); return s; },
  oboe: () => { const s = parse('(D5:8 E5:8 F5:8 G5:8) A5:4 | Bb5:4 A5:8. G5:16 F5:4 | E5:4 C#5:4 A4:4 | D5:2. | A5:4 8vaD5:4 8vaE5:4 | D5:2 r:4', { key: -1, time: { b: 3, bt: 4 }, name: 'Oboe', title: 'Oboenstudie' }); s.measures[1].segno = true; s.measures[2].toCoda = true; s.measures[4].jump = 'ds'; s.measures[5].coda = true; return s; },
  klavier: () => { const s = parse('[C4E4G4]:2 [D4F4A4]:4 [B3D4G4]:4 | [C4E4G4C5]:1 | C5:8 B4:8 A4:8 G4:8 F4:4 E4:4 | [D4F4]:2 [C4E4]:2', { name: 'Klavier', title: 'Klavierstudie' }); const l = parse('C3:2 F2:4 G2:4 | C2:1 | [F2A2C3]:2 [G2B2]:2 | [G2B2]:2 [C2C3]:2', { clef: F }); s.parts[0].staves = 2; s.parts[0].clefs = [{ s: 'G', l: 2 }, F]; s.parts[0].m.forEach((m, i) => m.v.push({ st: 1, ev: l.parts[0].m[i].v[0].ev })); return s; },
};
