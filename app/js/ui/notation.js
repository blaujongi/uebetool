import { partsOf } from '../core/einfuegen.js';
// Zeichnet das Notenmodell mit VexFlow (globales Skript vendor/vexflow-bravura.js) als SVG.
import { groupsOf } from '../core/groups.js'; import { contexts, eventTicks, timeTicks, stepIndex, fromStepIndex, keyAlter, openSlurs, PPQ, measureTicks } from '../core/model.js';
import { evenLines, spread } from '../core/gleichmass.js'; import { tiedFrom } from '../core/musicxml.js'; import { staffNames, shortVoice } from '../core/choir.js';

const MAJ = { '-7': 'Cb', '-6': 'Gb', '-5': 'Db', '-4': 'Ab', '-3': 'Eb', '-2': 'Bb', '-1': 'F', 0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F#', 7: 'C#' };
const ACC = { '-2': 'bb', '-1': 'b', 0: 'n', 1: '#', 2: '##' };
const DUR = { 0.5: '1/2', 1: 'w', 2: 'h', 4: 'q', 8: '8', 16: '16', 32: '32', 64: '64' };
const ART = { staccato: 'a.', staccatissimo: 'av', tenuto: 'a-', accent: 'a>', marcato: 'a^', portato: null };
export function clefName(c) {
  if (c.s === 'P') return 'percussion'; if (c.s === 'F') return c.l === 3 ? 'baritone-f' : 'bass';
  if (c.s === 'C') return { 1: 'soprano', 2: 'mezzo-soprano', 3: 'alto', 4: 'tenor' }[c.l] || 'alto';
  return 'treble';
}
/** Stufe der Mittellinie eines Schlüssels */
export const midLine = (c) => ({ treble: 34, bass: 22, alto: 28, tenor: 26, percussion: 34, 'baritone-f': 24, soprano: 32, 'mezzo-soprano': 30 }[clefName(c)]) + 0;
const clefAnn = (c) => (c.o ? (c.o > 0 ? '8va' : '8vb') : undefined);

/**
 * @param {HTMLElement} host
 * @param {{pi?:number, from?:number, to?:number, width?:number, scale?:number, keepBreaks?:boolean, voices?:number[], original?:boolean, head?:boolean, headEdit?:boolean, top?:number, gleich?:boolean}} o
 * gleich: gleich viele, gleich breite Takte je Zeile und Noten im Abstand ihrer Dauer, damit die Marke beim Spielen gleichmäßig läuft
 */
export function drawScore(host, score, o = {}) {
  const VF = window.VexFlow; const { pi = 0, from = 0, to = score.measures.length - 1, scale = 1, voices = null, gleich = false, keepBreaks = !gleich } = o;
  const part = score.parts[pi]; const ctx = contexts(score, part); const metre = groupsOf(score, ctx); const lens = measureTicks(score);
  const W = Math.max(260, Math.floor((o.width || host.clientWidth || 800) / scale) - 18); const L = 8;
  host.replaceChildren();
  const box = document.createElement('div'); box.className = 'vf'; host.append(box);
  const R = new VF.Renderer(box, VF.Renderer.Backends.SVG); R.resize(W + 16, 200); const g = R.getContext();
  const stavesShown = [...Array(part.staves).keys()].filter((st) => !voices || part.m.some((m) => m.v.some((v, vi) => v.st === st && voices.includes(vi))));
  const build = (mi) => buildMeasure(VF, score, part, mi, ctx[mi], voices);
  // Mindestbreiten bestimmen
  const items = [];
  for (let mi = from; mi <= to; mi++) {
    const b = build(mi); let w = 60; let need = 0; let want = 0;
    if (b.voices.length) { const f = new VF.Formatter(); byStaff(b.voices).forEach((v) => f.joinVoices(v)); w = Math.max(56, f.preCalculateMinTotalWidth(b.voices.map((v) => v.vf)) * 1.18 + 26); if (gleich) { need = tight(f, b); const d = Math.min(1, ...steps(b, lens[mi])); want = Math.max(need, Math.max(22, 36 + 7 * Math.log2((d * lens[mi]) / PPQ)) / d); /* Sechzehntel 22, Viertel 36 */ } }
    const w0 = w; if (score.measures[mi].rs) w += 14; if (score.measures[mi].re) w += 12;
    if (mi > from && part.m[mi].key !== undefined) w += 14 + 9 * Math.max(Math.abs(part.m[mi].key), 2); if (mi > from && score.measures[mi].time) w += 26; if (mi > from && part.m[mi].clef) w += 28;
    items.push({ mi, w, need, want, more: w - w0, len: lens[mi] });
  }
  const head = (mi, first) => 40 + 10 * Math.abs(ctx[mi].key) + (first || score.measures[mi].time ? 26 : 0);
  // Zeilen: vorhandene Umbrüche bleiben; passt eine Originalzeile nicht, wird sie gleichmäßig auf mehrere verteilt
  const PT = o.ohneTeile || from ? [] : partsOf(score); const TK = new Map(PT.length > 1 ? PT.map((p, i) => [p.a, [i, p]]) : []);
  const groups = []; for (const it of items) { const m = score.measures[it.mi]; if (!groups.length || (keepBreaks && (m.sys || m.page) && it.mi !== from) || TK.has(it.mi)) groups.push([]); groups[groups.length - 1].push(it); }
  // Namen der Stimmen vor den Notenzeilen: in der ersten Zeile ausgeschrieben, danach kurz
  const names = part.names || staffNames(score, pi); const wide = (f) => (names?.some((n) => n.some(Boolean)) ? 13 + Math.max(...names.flat().map((n) => f(n).length), 1) * 6.4 : 0); const lead = (first) => (first ? wide((n) => n) : wide(shortVoice));
  const systems = []; const room = W * 1.06;
  if (gleich) systems.push(...evenLines(groups, (mi, first) => W - head(mi, first) - lead(first), from));
  else for (const G of groups) {
    const fits = (limit) => { const out = []; let cur = null; let used = 0; for (const it of G) { if (!cur || used + it.w > limit) { cur = []; out.push(cur); used = head(it.mi, it.mi === from) + lead(it.mi === from); } cur.push(it); used += it.w; } return out; };
    const least = fits(room); systems.push(...(least.length > 1 ? even(G, least.length, (l) => { const f = l[0].mi === from; const free = W - head(l[0].mi, f) - lead(f); const sum = l.reduce((a, b) => a + b.w, 0); return l.length > 1 && sum > free + room - W ? Infinity : Math.log(free / sum) ** 2; }) : least));
  }
  const res = { host, box, notes: new Map(), bars: new Map(), systems: [], items: [], gleich, scale, part, score, pi, width: W + L, edit: !!o.headEdit };
  /** Merkt sich ein Zeichen, damit es im Editor eingekreist werden kann. ref: Takt- oder Ereignisnummer */
  const reg = (kind, ref, e, at) => { if (e) { (Array.isArray(e) ? e : [e]).forEach((x) => { x.dataset.el = kind + ':' + ref; }); } res.items.push({ kind, ref, els: Array.isArray(e) ? e : e ? [e] : [], ...at }); return e; }; res.reg = reg;
  const ties = []; let y = o.top ?? 0; if (from === 0 && (o.head || o.headEdit)) y += drawHead(box, score, W + 16, y, reg, o.headEdit);
  // Dehnung je Zeile; die letzte Zeile ist so weit gesetzt wie die davor und füllt nur dann die ganze Breite
  const pull = systems.map((sys, si) => (W - head(sys[0].mi, si === 0) - lead(si === 0)) / sys.reduce((a, b) => a + b.w, 0)); const z = pull.length - 1; const before = pull.slice(Math.max(0, z - 3), z); pull[z] = Math.min(pull[z], before.length ? Math.max(1, before.reduce((a, b) => a + b, 0) / before.length) * 1.08 : 1.6); if (z && pull[z] * systems[z].reduce((a, b) => a + b.w, 0) > (W - head(systems[z][0].mi, false) - lead(false)) * 0.9) pull[z] = (W - head(systems[z][0].mi, false) - lead(false)) / systems[z].reduce((a, b) => a + b.w, 0);
  const small = Math.min(15.5, Math.max(9.5, 10.5 / scale)); // Taktzahlen bleiben auch bei kleinen Noten lesbar
  systems.forEach((sys, si) => {
    const h0 = head(sys[0].mi, si === 0); const ld = lead(si === 0); const stretch = pull[si];
    const ext = stavesShown.map((st) => extent(part, sys, st, ctx, voices));
    const marks = sys.some(({ mi }) => { const m = score.measures[mi]; return m.tempo || m.segno || m.coda || m.volta || m.fine || m.toCoda || m.jump || m.text || m.mark; }) ? 24 : 0;
    const texts = sys.some(({ mi }) => part.m[mi].v.some((v) => v.ev.some((e) => e.text || e.ott))) ? 18 : 0;
    const bow = sys.some(({ mi }) => part.m[mi].v.some((v) => v.ev.some((e) => e.ss || e.se))) ? 8 : 0; // Platz für Bindebögen, damit sich die zweier Zeilen nicht berühren
    const y0 = y; const tk = TK.get(sys[0].mi); if (tk) { const [i, p] = tk; if (si) y += 26; const t = `Teil ${i + 1} · Takt ${p.from}–${p.to}${p.frag ? ' (Zahlen unsicher)' : ''}`; const fs = Math.min(17, Math.max(12, 12 / scale)); svgPath(box, `M${L} ${y + 2}h${W}v${fs + 11}h${-W}z`).setAttribute('class', 'teilkopf band'); svgText(box, t, L + 9, y + fs + 5, 'bold', fs, 'start', 'teilkopf'); y += fs + 16; }
    let sy = y + 6 + bow; const tops = stavesShown.map((st, k) => { const t = sy + Math.max(k ? 14 : 16 + small * 0.72, ext[k].up * 5) + (k ? 6 : marks + texts); sy = t + 40 + Math.max(14, ext[k].down * 5) + (ext[k].dyn ? 26 : 4) + (ext[k].lyr ? 18 : 0); return t; }); sy += bow;
    let x = L + ld; const sysInfo = { y: y0, h: sy - y0, tops, staves: stavesShown, x, bars: [] };
    if (ld) stavesShown.forEach((st, k) => { const n = (names[st] || []).filter(Boolean); n.forEach((t, i) => svgText(box, si ? shortVoice(t) : t, x - 16, tops[k] + 24 + (i - (n.length - 1) / 2) * 15, 'normal', 11.5, 'end', 'vname')); });
    sys.forEach((it, k) => {
      const { mi } = it; const m = score.measures[mi]; const w = (gleich ? it.sw : it.w * stretch) + (k ? 0 : h0); const b = build(mi);
      const staves = stavesShown.map((st, sk) => {
        const s = new VF.Stave(x, tops[sk] - 40, w); const c = ctx[mi].clefs[st] || { s: 'G', l: 2 };
        if (k === 0) { s.addClef(clefName(c), undefined, clefAnn(c)); if (ctx[mi].key && c.s !== 'P') s.addKeySignature(MAJ[ctx[mi].key]); } else {
          if (part.m[mi].clef?.[st]) { s.addClef(clefName(c), 'small', clefAnn(c)); reg('clef', mi, null, { x: x + 12, y: tops[sk] + 20 }); }
          if (part.m[mi].key !== undefined && c.s !== 'P') { const before = ctx[mi - 1].key; if (before !== ctx[mi].key) { s.addKeySignature(MAJ[ctx[mi].key], MAJ[before]); reg('key', mi, null, { x: x + (part.m[mi].clef?.[st] ? 40 : 16), y: tops[sk] + 20 }); } }
        }
        if ((mi === from) || m.time) { const t = ctx[mi].time; s.addTimeSignature(t.sym === 'common' ? 'C' : t.sym === 'cut' ? 'C|' : `${t.b}/${t.bt}`); }
        const T = VF.BarlineType || VF.Barline.type;
        if (m.rs) s.setBegBarType(T.REPEAT_BEGIN); else if (k) s.setBegBarType(T.NONE);
        s.setEndBarType(m.re ? T.REPEAT_END : m.bar === 'final' || mi === score.measures.length - 1 ? T.END : m.bar === 'double' ? T.DOUBLE : T.SINGLE);
        s.setContext(g).draw(); return s;
      });
      if (m.rs) reg('rs', mi, null, { x: x + (k ? 5 : h0 - 8), y: tops[0] + 20 }); if (m.re) reg('re', mi, null, { x: x + w - 5, y: tops[0] + 20 }); if (m.bar === 'double') reg('bar', mi, null, { x: x + w - 2, y: tops[0] + 20 }); if (mi < score.measures.length - 1 && !m.re) reg('strich', mi, null, { x: x + w, y: tops[0] + 20, top: tops[0], bottom: tops[tops.length - 1] + 40 });
      if (staves.length > 1) { const T = VF.StaveConnector.type; if (!k) for (const t of [T.BRACE, T.SINGLE_LEFT]) new VF.StaveConnector(staves[0], staves[staves.length - 1]).setType(t).setContext(g).draw(); new VF.StaveConnector(staves[0], staves[staves.length - 1]).setType(m.bar === 'final' || mi === score.measures.length - 1 ? T.BOLD_DOUBLE_RIGHT : T.SINGLE_RIGHT).setContext(g).draw(); }
      const x0 = Math.max(...staves.map((s) => s.getNoteStartX())); staves.forEach((s) => s.setNoteStartX(x0)); if (m.time && mi) reg('time', mi, null, { x: x0 - 14, y: tops[0] + 20 });
      const x1 = x + w; let zero = x0 + 4;
      for (const v of b.voices) { const s = staves[stavesShown.indexOf(v.st)]; v.stave = s; v.vf.setStave(s); }
      if (b.voices.length) {
        const f = new VF.Formatter(); byStaff(b.voices).forEach((v) => f.joinVoices(v));
        f.format(b.voices.map((v) => v.vf), Math.max(20, x1 - x0 - (m.re ? 26 : 16)));
        // Zu voller Takt: enger setzen, statt über den Rand zu laufen
        const tc = f.getTickContexts()?.list.map((t) => f.getTickContexts().map[t]) || []; const far = tc.length ? tc[tc.length - 1].getX() + 14 : 0; const free = x1 - x0 - (m.re ? 20 : 10); if (far > free) tc.forEach((t) => t.setX((t.getX() * (free - 14)) / Math.max(1, far - 14)));
        if (gleich) { const list = f.getTickContexts().list.map((t) => f.getTickContexts().map[t]); const first = b.voices[0].notes.find((n) => !n.ghost); first?.vf.setStave(b.voices[0].stave); const pad = first ? first.vf.getAbsoluteX() - x0 - first.vf.getTickContext().getX() : 12; const when = new Map(); for (const v of b.voices) for (const n of v.notes) if (!n.ev?.gr) when.set(n.vf.getTickContext(), n.at); const g1 = gaps(f, b); const pos = spread(list.map((t) => (when.get(t) || 0) / lens[mi]), g1, x1 - x0 - pad, m.re ? 15 : 4, k === sys.length - 1); if (pos) list.forEach((t, i) => t.setX(pos[i])); zero = x0 + pad + 11; }
      }
      const anchors = new Map([[0, zero]]);
      for (const v of b.voices) {
        const beams = makeBeams(VF, v, { groups: beamGroups(VF, ctx[mi].time, metre[mi]?.g), ...(v.dir ? { stemDirection: v.dir } : {}), flatBeams: false });
        v.vf.draw(g, v.stave); beams.forEach((bm) => bm.setContext(g).draw());
        // Beim Balkensetzen dreht VexFlow die Ziffer auf die Balkenseite; hier gilt wieder die gewählte Seite, sonst rutscht sie in die Zeile darunter
        v.tuplets.forEach(({ vf, id, loc }) => { vf.setTupletLocation(loc); const bs = vf.getNotes().map((n) => n.getBeam?.()); vf.setBracketed(!bs[0] || bs.some((x) => x !== bs[0]) || bs[0].getNotes().length !== bs.length); const el = g.openGroup('tup'); vf.setContext(g).draw(); g.closeGroup(); const tx = [...el.querySelectorAll('text')]; const bb = tx[0]?.getBBox(); reg('tup', id, tx, { below: loc < 0, x: bb ? bb.x + bb.width / 2 : 0, y: +(tx[0]?.getAttribute('y') || 0) - 5 }); });
        for (const n of v.notes) {
          if (n.ghost) continue;
          const el = n.vf.getSVGElement?.(); if (el) { el.dataset.id = n.ev.id; if (n.ev.uns) el.classList.add('uns'); if (n.ev.hid) el.classList.add('hid'); }
          const nx = n.vf.getAbsoluteX(); const ys = n.ev.k === 'n' ? n.vf.getYs() : [n.vf.getStave().getYForLine(2)];
          if (!n.ev.gr && !(n.ev.full)) { const a = anchors.get(n.at); anchors.set(n.at, a === undefined || n.at === 0 ? nx + 5 : Math.min(a, nx + 5)); }
          res.notes.set(n.ev.id, { el, x: nx, ys, ev: n.ev, mi, sys: si, st: v.st, vi: v.vi, vf: n.vf, stave: v.stave, w: 12 });
        }
      }
      // Beschriftungen über dem ersten System der Stimme
      const top = tops[0]; const label = (t, tx, ty, st = 'italic', sz = 11, anchor = 'start', cls = '') => svgText(box, t, tx, ty, st, sz, anchor, cls);
      let lab = top - Math.max(14, ext[0].up * 5) - texts;
      if (m.n > 0) {
        // Hohe Noten am Taktanfang: die Zahl rückt darüber
        const near = x + (k ? 2 : 0) + String(m.n).length * small * 0.52 + 3; const high = k ? Math.min(1e9, ...b.voices.filter((v) => v.st === stavesShown[0]).flatMap((v) => v.notes.filter((n) => !n.ghost && n.ev.k === 'n' && n.vf.getAbsoluteX() - 10 < near).map((n) => Math.min(...n.vf.getYs(), n.vf.hasStem?.() ? n.vf.getStemExtents().topY : 1e9)))) : 1e9;
        const ny = Math.min(k ? top - 5 : top - 16, high - 7); if (k) lab = Math.min(lab, ny - small * 0.72 - (m.mark && !m.tempo ? 7 : 4)); // Beschriftung steht über der Taktzahl, nicht darauf
        label(String(m.n) + (o.headEdit && mi && !TK.has(mi) && m.n > score.measures[mi - 1].n + 1 ? `  (Takt ${score.measures[mi - 1].n + 1}${m.n > score.measures[mi - 1].n + 2 ? `–${m.n - 1}` : ''} fehlt)` : ''), x + (k ? 2 : 0), ny, 'normal', small, 'start', 'mnum' + (k ? '' : ' erste'));
      }
      if (m.tempo) reg('tempo', mi, label(`${m.tempo.text ? m.tempo.text + ' ' : ''}${{ 2: '𝅗𝅥', 4: '♩', 8: '♪' }[m.tempo.unit || 4] || '♩'}${m.tempo.dot ? '.' : ''} = ${m.tempo.per || m.tempo.bpm}`, x + (k ? 4 : 30), lab, 'bold', 13)); else if (o.headEdit && mi === 0) reg('tempo', 0, label('♩ = ? Tempo ergänzen', x + 30, lab, 'normal', 13, 'start', 'ph'), { ph: true });
      if (m.mark) { const mx = x + (k ? 4 : 10 + 0.58 * small * String(m.n || '').length); const my = lab - (m.tempo ? 13 : 0); const bw = 9 * m.mark.length + 8; svgPath(box, `M${mx - 4} ${my - 13}h${bw}v17h${-bw}z`); reg('mark', mi, label(m.mark, mx - 4 + bw / 2, my, 'bold', 14, 'middle', 'mark')); }
      if (m.segno) reg('segno', mi, label('𝄋', x + 4, lab, 'normal', 22)); if (m.coda) reg('coda', mi, label('𝄌', x + 4, lab, 'normal', 24));
      if (m.toCoda) reg('toCoda', mi, label('To Coda 𝄌', x1 - 6, lab, 'italic', 12, 'end')); if (m.fine) reg('fine', mi, label('Fine', x1 - 6, lab, 'italic', 12, 'end')); if (m.jump) reg('jump', mi, label(m.jumpText || (m.jump === 'dc' ? 'D.C.' : 'D.S.'), x1 - 6, lab, 'italic', 12, 'end'));
      if (m.volta) {
        const first = String(score.measures[mi - 1]?.volta) !== String(m.volta); const last = String(score.measures[mi + 1]?.volta) !== String(m.volta); const vy = lab - 10; const vx = k ? x + 2 : x0 - 12;
        const vp = svgPath(box, `M${vx} ${first ? vy + 14 : vy} V${vy} H${x1 - 3} ${last && m.re ? `V${vy + 14}` : ''}`); reg('volta', mi, first ? [vp, label(m.volta.join('.') + '.', vx + 5, vy + 12, 'normal', 11)] : vp);
      }
      if (m.re > 2) label(`${m.re}×`, x1 - 4, top - 6, 'normal', 11, 'end');
      // Gestrichelte Linien gliedern den Takt; sie stehen vor der ersten Note nach der Stelle
      for (const at of m.dash || []) { let gx = 1e9; let last = x0; for (const v of b.voices) for (const n of v.notes) { if (n.ghost) continue; const nx = n.vf.getAbsoluteX(); if (n.at >= at - 2) gx = Math.min(gx, nx - (n.vf.getMetrics?.().modLeftPx || 0)); else last = Math.max(last, nx + 12); } const dx = gx > 1e8 ? (last + x1) / 2 : Math.max((last + gx) / 2, gx - 9); const bt = tops[tops.length - 1] + 40; const el = svgPath(box, `M${dx} ${top}V${bt}`, 'glinie'); reg('glinie', `${mi}:${at}`, el, { x: dx, y: top + 20, top, bottom: bt }); }
      const bar = { mi, sys: si, x, w, x0, top, bottom: tops[tops.length - 1] + 40, y, h: sysInfo.h, tops, anchors: [...anchors].sort((a, c) => a[0] - c[0]), len: lens[mi] };
      res.bars.set(mi, bar); sysInfo.bars.push(bar);
      if (o.uncertain?.has(mi)) svgRect(box, x + 1, top - 12, w - 2, bar.bottom - top + 24, 'unsbar');
      ties.push(b); x += w;
    });
    res.systems.push(sysInfo); y = sy;
  });
  drawSpans(VF, g, box, score, part, res, from, to);
  R.resize(W + 16, y + 10);
  const svg = box.querySelector('svg'); svg.setAttribute('viewBox', `0 0 ${W + 16} ${y + 10}`); box.style.width = ''; svg.setAttribute('width', (W + 16) * scale); svg.setAttribute('height', (y + 10) * scale); svg.style.width = (W + 16) * scale + 'px'; svg.style.height = (y + 10) * scale + 'px'; res.svg = svg; res.height = y + 10; res.width = W + 16;
  /** Notenposition zu Takt + Tickversatz */
  /** Bei gleichmäßigem Satz läuft die Marke ohne Sprung bis zur ersten Note des nächsten Takts */
  const barEnd = (b) => { const n = gleich && res.bars.get(b.mi + 1); return n && n.sys === b.sys ? n.anchors[0][1] : b.x + b.w - 4; };
  /** Umkehrung von xAt: Zeitpunkt im Takt zu einer Stelle und der Rest in Pixeln (vor der ersten Note, nach der letzten) */
  res.tickAt = (mi, x) => { const b = res.bars.get(mi); const A = [...b.anchors, [b.len, barEnd(b)]]; let i = 0; while (i < A.length - 2 && A[i + 1][1] <= x) i++; const [t0, x0] = A[i]; const [t1, x1] = A[i + 1]; const at = t0 + Math.min(1, Math.max(0, (x - x0) / Math.max(1, x1 - x0))) * (t1 - t0); return { at, dx: x - res.xAt(mi, at).x }; };
  res.xAt = (mi, tick) => {
    const b = res.bars.get(mi); if (!b) return null; const A = b.anchors; let i = 0; while (i < A.length - 1 && A[i + 1][0] <= tick) i++;
    const [t0, x0] = A[i]; const [t1, x1] = A[i + 1] || [b.len, barEnd(b)]; return { x: x0 + (x1 - x0) * Math.min(1, Math.max(0, (tick - t0) / Math.max(1, t1 - t0))), bar: b };
  };
  res.toLocal = (e) => { const r = svg.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * (W + 16), y: ((e.clientY - r.top) / r.height) * (y + 10) }; };
  /** Nächste Note am Finger; wide = großzügig, wenn nur Noten gemeint sein können */
  res.hit = (p, wide = false) => {
    const far = wide ? 38 / scale : Math.max(20, 24 / scale); const over = wide ? 12 : 4;
    let best = null; for (const [id, n] of res.notes) { const b = res.bars.get(n.mi); if (p.y < b.y - over || p.y > b.y + b.h + over) continue; const dy = Math.min(...n.ys.map((v) => Math.abs(v - p.y))); const d = Math.hypot((n.x + 6 - p.x) * 1.3, dy * 0.6); if (d < far && (!best || d < best.d)) best = { d, id, n, pk: n.ys.map((v, i) => [Math.abs(v - p.y), i]).sort((a, c) => a[0] - c[0])[0][1] }; }
    return best;
  };
  res.barAt = (p) => { for (const b of res.bars.values()) if (p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h) return b; return null; };
  return res;
}
/** Takte so auf n Zeilen verteilen, dass alle Zeilen möglichst gleich weit gesetzt sind; cost bewertet eine Zeile */
function even(G, n, cost) {
  const N = G.length; let best = Array(N + 1).fill(Infinity); best[0] = 0; const cut = [];
  for (let k = 0; k < n; k++) { const next = Array(N + 1).fill(Infinity); cut[k] = []; for (let e = k + 1; e <= N; e++) for (let a = e - 1; a >= k; a--) { if (best[a] === Infinity) continue; const c = best[a] + cost(G.slice(a, e)); if (c < next[e]) { next[e] = c; cut[k][e] = a; } if (cost(G.slice(a, e)) === Infinity) break; } best = next; }
  const out = []; for (let k = n - 1, e = N; k >= 0; k--) { const a = cut[k][e]; out.unshift(G.slice(a, e)); e = a; } return out;
}
/** Abstand, den jede Notenstelle mindestens vor sich braucht (die erste: bis zum Taktanfang), und der Platz nach der letzten */
function gaps(f, b) {
  const { list, map } = f.getTickContexts(); const ly = new Map(); for (const v of b.voices) for (const n of v.notes) if (!n.ghost && n.ev.lyr) { const t = n.vf.getTickContext(); ly.set(t, Math.max(ly.get(t) || 0, n.ev.lyr.length * 2.9)); }
  const M = list.map((t) => { const c = map[t]; const q = c.getMetrics(); return { l: Math.max(0, (q.totalLeftPx || 0) - 2), r: (q.notePx > 20 ? 14 : Math.max(11, (q.notePx || 0) - 1)) + (q.totalRightPx || 0), ly: ly.get(c) || 0 }; });
  return { before: M.map((q, i) => (i ? Math.max(M[i - 1].r + q.l + 1, M[i - 1].ly && q.ly ? M[i - 1].ly + q.ly + 3 : 0) : q.l)), after: M.length ? M[M.length - 1].r : 0 };
}
/** Abstände der Notenstellen als Anteil am Takt */
const steps = (b, len) => { const T = [...new Set(b.voices.flatMap((v) => v.notes.filter((n) => !n.ghost).map((n) => n.at)))].sort((p, q) => p - q); return T.slice(1).map((t, i) => (t - T[i]) / len).filter((d) => d > 0.001); };
/** Kleinste gut lesbare Breite eines Takts */
const tight = (f, b) => { const q = gaps(f, b); return q.before.reduce((a, v) => a + v + 2, 0) + q.after + 20; };
const byStaff = (vs) => { const m = {}; vs.forEach((v) => (m[v.st] ||= []).push(v.vf)); return Object.values(m); };
/** Balken nach Taktart; von Hand getrennte oder verbundene Noten (ev.bm) gehen vor */
function makeBeams(VF, v, opt) {
  const list = v.notes.filter((n) => !n.ev.gr && !n.ghost); const auto = VF.Beam.generateBeams(list.map((n) => n.vf), opt); if (!list.some((n) => n.ev.bm)) return auto;
  const runs = []; list.forEach((n, i) => { const can = n.ev.k === 'n' && !n.ev.full && n.ev.dur.b >= 8; if (!can) { runs.push(null); return; } const p = i && list[i - 1].vf; const on = n.ev.bm === 'j' || (n.ev.bm !== 's' && p && n.vf.getBeam() && p.getBeam() === n.vf.getBeam()); const last = runs[runs.length - 1]; if (on && last) last.push(n); else runs.push([n]); });
  for (const n of list) n.vf.beam = undefined; const out = [];
  for (const r of runs) { if (!r) continue; const ds = r.flatMap((n) => n.vf.getKeyProps().map((k) => k.line - 3)); const far = ds.reduce((a, d) => (Math.abs(d) > Math.abs(a) ? d : a), 0); const dir = opt.stemDirection || (far >= 0 ? -1 : 1); r.forEach((n) => n.vf.setStemDirection(dir)); if (r.length > 1) out.push(new VF.Beam(r.map((n) => n.vf))); }
  return out;
}
function beamGroups(VF, t, g) { if (g && t.bt >= 8) return g.map((n) => new VF.Fraction(n, t.bt)); if (t.bt >= 8 && t.b % 3 === 0) return [new VF.Fraction(3, t.bt)]; return [new VF.Fraction(1, 4)]; }
function extent(part, sys, st, ctx, voices) {
  let up = 0; let down = 0; let dyn = false; let lyr = false;
  const open = {};
  for (const { mi } of sys) { const mine = part.m[mi].v.filter((v, vi) => v.st === st && (!voices || voices.includes(vi))); mine.forEach((v, li) => {
    const dir = mine.length > 1 ? (li % 2 ? -1 : 1) : 0; const mid = midLine(ctx[mi].clefs[st] || { s: 'G', l: 2 });
    for (const e of v.ev) { const key = v.st + '.' + li; const forms = Object.values(e.sp || {}); const inSlur = open[key] || e.sl || e.se; open[key] = Math.max(0, (open[key] || 0) + (e.sl || 0) - (e.se || 0)); const arch = Math.max(0, ...forms.map((f) => (f.h || 0) / 6)); if (forms.some((f) => f.u === -1)) down = Math.max(down, 9 + arch); else if (arch) up = Math.max(up, 6 + arch); if (e.dyn || e.hp) dyn = true; if (e.lyr) lyr = true; for (const p of e.p) { const d = stepIndex(p) - mid; const stem = d < 0 ? 7 : 0; up = Math.max(up, d + stem - 4 + (e.art || inSlur || e.orn || e.ferm ? 3 : 0)); down = Math.max(down, -d + (d >= 0 ? 7 : 0) - 4 + (e.art ? 2 : 0)); }
      // Platz für die Triolenziffer, sonst rutscht sie optisch in die Nachbarzeile
      if (e.dur.t && !e.full) { const ds = e.p.map((p) => stepIndex(p) - mid); if ((e.dur.t.pos || dir || 1) > 0) up = Math.max(up, 7, ...ds.map((d) => d + (dir > 0 || (!dir && d < 0) ? 7 : 0) + 1)); else down = Math.max(down, 8, ...ds.map((d) => -d + (dir < 0 || (!dir && d >= 0) ? 7 : 0) + 2)); } }
  }); }
  return { up: up + 1, down: down + 1, dyn, lyr };
}
function buildMeasure(VF, score, part, mi, ctx, voices) {
  const bar = timeTicks(ctx.time); const out = []; const perStaff = {};
  part.m[mi].v.forEach((v, vi) => { if (!voices || voices.includes(vi)) (perStaff[v.st] ||= []).push([v, vi]); });
  for (const [stS, list] of Object.entries(perStaff)) {
    const st = +stS; const alt = {};
    // Vorzeichen in zeitlicher Reihenfolge über alle Stimmen des Systems bestimmen
    const show = new Map(); const seq = [];
    list.forEach(([v, vi]) => { let t = 0; v.ev.forEach((e, ei) => { seq.push({ t, e, vi, ei }); t += eventTicks(e, bar); }); });
    seq.sort((a, b) => a.t - b.t).forEach(({ e, vi, ei }) => e.p.forEach((p, k) => { const key = p.s + p.o; const cur = alt[key] ?? keyAlter(ctx.key, p.s); if (cur !== p.a && !(tiedFrom(part, mi, vi, ei, p))) { show.set(e.id + k, ACC[p.a]); alt[key] = p.a; } }));
    list.forEach(([v, vi], li) => {
      const dir = list.length > 1 ? (li % 2 ? -1 : 1) : 0; let clef = ctx.clefs[st] || { s: 'G', l: 2 }; let at = 0; const notes = []; const tup = new Map(); const pend = [];
      const evs = v.ev.length ? v.ev : [];
      for (const e of evs) {
        const ticks = eventTicks(e, bar);
        if (e.clef) { clef = e.clef; const cn = new VF.ClefNote(clefName(clef), 'small', clefAnn(clef)); notes.push({ ev: e, vf: cn, at, ghost: true }); }
        const mid = midLine(clef); let n;
        const dur = e.full ? 'w' : DUR[e.dur.b]; const dots = e.full ? 0 : e.dur.d || 0;
        if (e.k === 'r' || !e.p.length) {
          const pos = fromStepIndex(mid + (dir ? dir * 4 : 0)); n = new VF.StaveNote({ keys: [`${pos.s.toLowerCase()}/${pos.o}`], duration: dur, dots, type: 'r', clef: clefName(clef), alignCenter: !!e.full && evs.length === 1 });
        } else {
          const ps = e.p.map((p, k) => ({ p, k })).sort((a, b) => stepIndex(a.p) - stepIndex(b.p)); e.p = ps.map((x) => x.p);
          const spec = { keys: ps.map(({ p }) => `${p.s.toLowerCase()}${p.a ? ACC[p.a] : ''}/${p.o}${e.x ? '/x2' : ''}`), duration: dur, dots, clef: clefName(clef), ...(dir ? { stemDirection: dir } : { autoStem: true }) };
          if (e.gr) { pend.push(new VF.GraceNote({ ...spec, slash: e.gr === 'a' })); notes.push({ ev: e, vf: pend[pend.length - 1], at, ghost: true }); ps.forEach(({ k }, i) => { const a = show.get(e.id + k); if (a) pend[pend.length - 1].addModifier(new VF.Accidental(a), i); }); continue; }
          n = new VF.StaveNote(spec);
          ps.forEach(({ k }, i) => { const a = show.get(e.id + k); if (a) n.addModifier(new VF.Accidental(a), i); });
          if (pend.length) { n.addModifier(new VF.GraceNoteGroup(pend.splice(0), true), 0); }
          const pos = dir ? (dir > 0 ? 3 : 4) : ps[0].p && stepIndex(ps[ps.length - 1].p) - mid >= 0 ? 3 : 4; // gegenüber dem Hals
          for (const a of e.art || []) { if (a === 'portato') { n.addModifier(new VF.Articulation('a-').setPosition(pos), 0); n.addModifier(new VF.Articulation('a.').setPosition(pos), 0); } else if (ART[a]) n.addModifier(new VF.Articulation(ART[a]).setPosition(a === 'marcato' ? 3 : pos), 0); }
          if (e.rep) n.addModifier(new VF.Tremolo(e.rep), 0);
          if (e.orn) n.addModifier(new VF.Ornament({ trill: 'tr', turn: 'turn', mordent: 'mordent', prall: 'mordentInverted' }[e.orn]), 0);
          if (e.br) n.addModifier(new VF.Annotation(',').setFont('serif', 20).setVerticalJustification(1), 0);
        }
        if (e.ferm) n.addModifier(new VF.Articulation('a@a').setPosition(3), 0);
        for (let d = 0; d < dots; d++) VF.Dot.buildAndAttach([n], { all: true });
        notes.push({ ev: e, vf: n, at });
        if (e.dur.t && !e.full) { const id = e.dur.t.g || e.id; (tup.get(id) || tup.set(id, { t: e.dur.t, id: e.id, n: [] }).get(id)).n.push(n); }
        at += Math.round(ticks);
      }
      const tuplets = [...tup.values()].map(({ t, n, id }) => ({ id, loc: t.pos || dir || 1, vf: new VF.Tuplet(n, { numNotes: t.n, notesOccupied: t.m, ratioed: false, bracketed: true }) }));
      const flow = notes.filter((n) => !(n.ev.gr)); if (!flow.length) return;
      const vf = new VF.Voice({ numBeats: ctx.time.b, beatValue: ctx.time.bt }).setMode(VF.Voice.Mode.SOFT); vf.addTickables(flow.map((n) => n.vf));
      out.push({ st, vi, dir, vf, notes, tuplets });
    });
  }
  return { voices: out };
}
/** Bögen, Gabeln, Dynamik, Texte und Oktavklammern über Taktgrenzen hinweg */
function drawSpans(VF, g, box, score, part, res, from, to) {
  const reg = res.reg; const nv = Math.max(...part.m.map((m) => m.v.length));
  for (let vi = 0; vi < nv; vi++) {
    const seq = []; for (let mi = from; mi <= to; mi++) for (const e of part.m[mi].v[vi]?.ev || []) { const n = res.notes.get(e.id); if (n) seq.push(n); }
    const open = []; let hp = null; let ott = null;
    seq.forEach((n, i) => {
      const e = n.ev; const next = seq[i + 1];
      if (e.tie && e.k === 'n') {
        const same = next && next.ev.k === 'n' ? e.p.map((p, k) => [k, next.ev.p.findIndex((q) => q.s === p.s && q.o === p.o && q.a === p.a)]).filter(([, b]) => b >= 0) : [];
        const parts = []; const mk = (a) => { const gr = g.openGroup('tie'); const st = new VF.StaveTie(a); if (e.tu) st.setDirection(-e.tu); st.setContext(g).draw(); g.closeGroup(); parts.push(gr); };
        if (same.length && next.sys === n.sys) mk({ firstNote: n.vf, lastNote: next.vf, firstIndexes: same.map((s) => s[0]), lastIndexes: same.map((s) => s[1]) });
        else if (same.length) { mk({ firstNote: n.vf, lastNote: undefined, firstIndexes: same.map((s) => s[0]), lastIndexes: same.map((s) => s[0]) }); mk({ firstNote: undefined, lastNote: next.vf, firstIndexes: same.map((s) => s[1]), lastIndexes: same.map((s) => s[1]) }); }
        if (parts.length) reg('tie', e.id, parts, { below: e.tu ? e.tu < 0 : n.vf.getStemDirection?.() === 1 });
      }
      for (let k = 0; k < (e.se || 0); k++) { const s = open.pop(); if (s) slur(s, n); }
      for (let k = 0; k < (e.sl || 0); k++) open.push(n);
      const base = Math.max(n.stave.getYForLine(4), ...n.ys) + (n.ev.k === 'n' && n.vf.getStemDirection?.() === -1 ? 34 : 10); const dy = Math.min(base, n.stave.getYForLine(4) + 48) + 14;
      if (e.dyn) reg('dyn', e.id, svgText(box, e.dyn, n.x + 5, dy, 'italic', 15, 'middle', 'dyn'));
      if (e.lyr) reg('lyr', e.id, svgText(box, e.lyr, n.x + 5, n.stave.getYForLine(4) + 40, 'normal', 11, 'middle'));
      if (e.text) reg('text', e.id, svgText(box, e.text, n.x, Math.min(n.stave.getYForLine(0), ...n.ys) - 18, 'italic', 12));
      if (hp && (e.hpe || e.hp || !next)) { hair(hp, n, dy); hp = null; } if (e.hp) hp = { n, dy, t: e.hp };
      const o = e.k === 'n' ? e.ott || 0 : ott?.o || 0;
      if (ott && (o !== ott.o || ott.sys !== n.sys)) { oct(ott); ott = null; } if (o) { if (!ott) ott = { o, a: n, b: n, sys: n.sys }; ott.b = n; ott.y = Math.min(ott.y ?? 1e9, o > 0 ? Math.min(n.stave.getYForLine(0), ...n.ys) - 14 : -Math.max(n.stave.getYForLine(4), ...n.ys) - 20); }
    });
    if (ott) oct(ott); // Bogen läuft über den gezeigten Bereich hinaus: bis zum Rand. Fehlt sein Ende ganz, steht er nur im Editor.
    const loose = openSlurs(part, vi); while (open.length) { const s = open.pop(); const k = loose.get(s.ev) || 0; if (k) loose.set(s.ev, k - 1); if (!k || res.edit) slur(s, { ...s, x: k ? s.x + 30 : res.width - 8 }, k ? ' offen' : ''); }
  }
  function slur(a, b, cls = '') {
    // Seite: gewählt, sonst gegenüber den Hälsen; bei gemischten Hälsen darüber. Hals und Balken auf der Bogenseite werden umgangen.
    const form = a.ev.sp?.[b.ev.id] || {}; const span = [...res.notes.values()].filter((n) => n.vi === a.vi && n.ev.k === 'n' && !n.ev.gr && (n.sys > a.sys || (n.sys === a.sys && n.x >= a.x)) && (n.sys < b.sys || (n.sys === b.sys && n.x <= b.x))); const up = form.u ? form.u > 0 : span.some((n) => n.vf.getStemDirection?.() === -1) || (a.vf.getStemDirection?.() ?? 1) === -1; const s = up ? -1 : 1; const made = [];
    const edge = (n) => { const head = up ? Math.min(...n.ys) : Math.max(...n.ys); if (n.ev.k !== 'n' || !n.vf.hasStem?.() || (n.vf.getStemDirection() === 1) !== up) return head; const t = n.vf.getStemExtents().topY; return up ? Math.min(head, t) : Math.max(head, t); }; const Y = (n) => edge(n) + s * 9; let mid = null;
    // Die Wölbung richtet sich nach den Noten unter dem Bogen, und zwar nur nach denen der eigenen Zeile
    const arc = (sys, x1, y1, x2, y2) => {
      const w = Math.max(1, x2 - x1); const at = (t) => y1 + (y2 - y1) * t; let k = 0;
      for (const n of span) { if (n.sys !== sys || n.x <= x1 || n.x >= x2 - 6) continue; const t = (n.x + 6 - x1) / w; k = Math.max(k, s * (edge(n) + s * 6 - at(t)) / Math.max(0.5, 3 * t * (1 - t))); }
      const h = Math.min(24, 7 + w * 0.09); k = s * (Math.max(k, h) + Math.max(form.h || 0, -h)); mid ||= { x: (x1 + x2) / 2, y: at(0.5) + k * 0.75 };
      const c1 = x1 + w * 0.25; const c2 = x1 + w * 0.75; const u = at(0.25) + k; const v = at(0.75) + k; made.push(svgPath(box, `M${x1} ${y1} C${c1} ${u} ${c2} ${v} ${x2} ${y2} C${c2} ${v + s * 2.6} ${c1} ${u + s * 2.6} ${x1} ${y1}Z`, 'slur' + cls));
    };
    if (a.sys === b.sys) arc(a.sys, a.x + 6, Y(a), b.x + 6, Y(b));
    else for (let q = a.sys; q <= b.sys; q++) { const bars = res.systems[q].bars; const line = res.systems[q].tops[Math.max(0, res.systems[q].staves.indexOf(a.st))] + (up ? -9 : 49); const free = (n) => (n ? Y(n) : line); /* Zeile ohne Noten: dicht an den Linien */ const row = span.filter((n) => n.sys === q); const l = q === a.sys; const r = q === b.sys; arc(q, l ? a.x + 6 : bars[0].x0 - 6, l ? Y(a) : free(row[0]), r ? b.x + 6 : Math.max(res.width - 2, (l ? a.x : 0) + 18), r ? Y(b) : l ? Y(a) : free(row[row.length - 1])); }
    reg('slur', a.ev.id + '|' + b.ev.id, made, { below: !up, ends: [{ x: a.x + 6, y: Y(a) }, { x: b.x + 6, y: Y(b) }], mid, vi: a.vi, s, form });
  }
  function hair(h, n, dy) { const x1 = h.n.x + (h.n.ev.dyn ? 20 : 0); const x2 = n.sys === h.n.sys ? n.x - 2 : res.width - 14; const y = h.dy - 5; reg('hp', h.n.ev.id, svgPath(box, h.t === '<' ? `M${x2} ${y - 5} L${x1} ${y} L${x2} ${y + 5}` : `M${x1} ${y - 5} L${x2} ${y} L${x1} ${y + 5}`), { ends: [{ x: x1, y }, { x: x2, y }], vi: h.n.vi, to: n.ev.id }); void dy; }
  function oct(o) { const y = Math.abs(o.y); reg('ott', o.a.ev.id + '|' + o.b.ev.id, [svgText(box, { 8: '8va', '-8': '8vb', 15: '15ma', '-15': '15mb' }[o.o], o.a.x - 2, y, 'italic', 11), svgPath(box, `M${o.a.x + 20} ${y - 4} H${Math.max(o.b.x + 16, o.a.x + 26)} v${o.o > 0 ? 7 : -7}`, 'dash')]); }
}
/** Kopf über dem ersten Takt: Überschrift in der Mitte, Komponist rechts. Liefert die Höhe. */
function drawHead(box, score, W, y, reg, edit) {
  let h = 0; const fit = (t, size) => Math.min(size, (W - 24) / (t.length * 0.52)); const title = score.title || (edit ? 'Überschrift ergänzen' : '');
  if (title) { const size = fit(title, 25); reg('title', 0, svgText(box, title, W / 2, y + 27, 'bold', size, 'middle', score.title ? 'head' : 'ph'), { ph: !score.title }); h += 34; }
  if (score.subtitle) { reg('subtitle', 0, svgText(box, score.subtitle, W / 2, y + h + 13, 'normal', fit(score.subtitle, 16), 'middle', 'head')); h += 20; }
  const who = score.composer || (edit ? 'Komponist ergänzen' : ''); if (who) { reg('composer', 0, svgText(box, who, W - 10, y + h + 15, 'normal', fit(who, 15), 'end', score.composer ? 'head' : 'ph'), { ph: !score.composer }); h += 20; }
  return h;
}
const NS = 'http://www.w3.org/2000/svg';
function svgText(box, t, x, y, style, size, anchor = 'start', cls = '') {
  const e = document.createElementNS(NS, 'text'); e.textContent = t; for (const [k, v] of Object.entries({ x, y, 'font-size': size, 'text-anchor': anchor, class: 'lbl ' + cls, 'font-family': /^[𝄋𝄌♩♪𝅗𝅥]/u.test(t) && t.length < 3 ? 'Bravura' : 'Academico, Bravura, serif' })) e.setAttribute(k, v);
  if (style === 'italic') e.setAttribute('font-style', 'italic'); if (style === 'bold') e.setAttribute('font-weight', 'bold'); box.querySelector('svg').append(e); return e;
}
function svgPath(box, d, cls = 'line') { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); e.setAttribute('class', cls); box.querySelector('svg').append(e); return e; }
function svgRect(box, x, y, w, h, cls) { const e = document.createElementNS(NS, 'rect'); for (const [k, v] of Object.entries({ x, y, width: w, height: h, rx: 4, class: cls })) e.setAttribute(k, v); box.querySelector('svg').prepend(e); return e; }
void PPQ;
