import { noteLost } from './lost.js'; import { PPQ, openSlurs, newEvent, newPart, uid, renumber, eventTicks, timeTicks, checkMeasures, SCHEMA, contexts, keyAlter, ottavaSemis, fromStepIndex, stepIndex } from './model.js';
import { parseXml, esc } from './xml.js'; import { groupsOf, takeBeams } from './groups.js';

const TYPES = { breve: 0.5, whole: 1, half: 2, quarter: 4, eighth: 8, '16th': 16, '32nd': 32, '64th': 64 };
const TYPE_OF = Object.fromEntries(Object.entries(TYPES).map(([a, b]) => [b, a]));
const ARTS = { staccato: 'staccato', staccatissimo: 'staccatissimo', tenuto: 'tenuto', accent: 'accent', 'strong-accent': 'marcato', 'detached-legato': 'portato' };
const ORN = { 'trill-mark': 'trill', turn: 'turn', mordent: 'mordent', 'inverted-mordent': 'prall' };

/** Dauer in Ticks → Notenwert, falls genau darstellbar */
export function ticksToDur(t) {
  for (const b of [0.5, 1, 2, 4, 8, 16, 32, 64]) for (const d of [0, 1, 2]) if (Math.abs((PPQ * 4) / b * (2 - 1 / 2 ** d) - t) < 1) return { b, d };
  return null;
}
/** Zerlegt eine Dauer in darstellbare Pausenwerte */
export function splitTicks(t) {
  const out = []; let r = t;
  for (const b of [1, 2, 4, 8, 16, 32, 64]) { const x = (PPQ * 4) / b; while (r >= x - 1) { out.push({ b, d: 0 }); r -= x; } }
  return out;
}

/**
 * MusicXML → Notenmodell.
 * @param {string} src
 * @param {{symbols?: Array, pageIndex?: number, minConf?: number}} opt symbols: Sicherheiten der Fotoerkennung
 */
export function importMusicXml(src, { symbols = null, page = 0, minConf = 0.75 } = {}) {
  const joins = new Map(); const alone = [];
  const root = parseXml(src);
  if (!root || root.tag !== 'score-partwise') throw new Error('Diese Datei enthält kein lesbares MusicXML (score-partwise).');
  const title = root.path('work', 'work-title')?.text.trim() || root.val('movement-title') || '';
  const creators = root.get('identification')?.all('creator') || [];
  const movement = root.val('movement-title')?.trim() || ''; const subtitle = movement && movement !== title ? movement : '';
  const composer = (creators.find((c) => c.attrs.type === 'composer') || creators[0])?.text.trim() || '';
  const score = { schema: SCHEMA, id: uid('s'), title, subtitle, composer, parts: [], measures: [] };
  const names = new Map((root.get('part-list')?.all('score-part') || []).map((p) => [p.attrs.id, p]));
  const conf = new Map();
  const votes = new Map(); // Uneinige Taktarten in den Stimmen (Lesefehler): die häufigste gilt
  for (const [, x, y, rhythm, pitch, c] of symbols || []) conf.set(`${x},${y}`, { rhythm, pitch, c });

  for (const px of root.all('part')) {
    const info = names.get(px.attrs.id);
    const part = newPart(info?.val('part-name') || 'Stimme'); part.m = []; part.clefs = [];
    score.parts.push(part);
    let div = 1; let time = { b: 4, bt: 4 }; const ott = {}; let slurs = {};
    const volta = { cur: null };
    let now = null;
    px.all('measure').forEach((mx, mi) => {
      const M = (score.measures[mi] ||= { id: uid('m') }); now = M;
      const pm = { v: [] }; part.m.push(pm);
      if (mx.attrs.implicit === 'yes' && mi === 0) M.pickup = true;
      else if (mx.attrs.implicit === 'yes') M.irr = true;
      const voices = new Map(); let pos = 0; let last = null; let pend = {};
      const getV = (name, st) => { const k = st + ':' + name; if (!voices.has(k)) voices.set(k, { st, ev: [], pos: 0 }); return voices.get(k); };
      for (const x of mx.children) {
        if (x.tag === 'harmony' || x.tag === 'figured-bass') noteLost(score, M, x.tag); if (x.tag === 'attributes') {
          div = x.num('divisions') || div;
          const k = x.get('key'); if (k) pm.key = k.num('fifths') || 0;
          const t = x.get('time'); if (t && t.val('beats')) { time = { b: t.val('beats').split('+').reduce((a, b) => a + +b, 0), bt: t.num('beat-type') || 4 }; if (t.attrs.symbol) time.sym = t.attrs.symbol; const w = (votes.get(M) || votes.set(M, []).get(M)); w.push(time); const n = (t) => w.filter((q) => q.b === t.b && q.bt === t.bt).length; M.time = w.reduce((x, q) => (n(q) > n(x) ? q : x)); }
          if (x.num('staves')) part.staves = Math.max(part.staves, x.num('staves'));
          for (const c of x.all('clef')) {
            const st = (+c.attrs.number || 1) - 1; const clef = { s: c.val('sign') === 'percussion' ? 'P' : c.val('sign'), l: c.num('line') || { G: 2, F: 4, C: 3 }[c.val('sign')] || 3 };
            const oc = c.num('clef-octave-change'); if (oc) clef.o = oc;
            if (mi === 0 && pos === 0) part.clefs[st] = clef;
            else if (pos === 0) (pm.clef ||= {})[st] = clef;
            else (pend.clef ||= {})[st] = clef;
          }
          const tr = x.get('transpose'); if (tr) part.tr = (tr.num('chromatic') || 0) + 12 * (tr.num('octave-change') || 0);
        } else if (x.tag === 'print') {
          if (mi && x.attrs['new-page'] === 'yes') M.page = true; else if (mi && x.attrs['new-system'] === 'yes') M.sys = true;
        } else if (x.tag === 'backup') { pos -= ((x.num('duration') || 0) * PPQ) / div; } else if (x.tag === 'forward') { pos += ((x.num('duration') || 0) * PPQ) / div; } else if (x.tag === 'direction' || x.tag === 'sound') {
          const later = () => { const at = Math.round(pos + ((x.num('offset') || 0) * PPQ) / div); return at > 0 ? { at } : {}; }; const snd = x.tag === 'sound' ? x : x.get('sound');
          if (snd) {
            const a = snd.attrs;
            if (a.dacapo === 'yes') M.jump = 'dc'; if (a.dalsegno) M.jump = 'ds'; if (a.fine) M.fine = true; if (a.tocoda) M.toCoda = true; if (a.segno) M.segno = true; if (a.coda) M.coda = true;
            if (a.tempo && !M.tempo) M.tempo = { bpm: Math.round(+a.tempo), ...later() };
          }
          for (const dt of x.all('direction-type')) for (const d of dt.children) {
            if (d.attrs.type !== 'stop' && d.attrs.type !== 'change' && d.attrs.type !== 'continue') noteLost(score, now, d.tag); if (d.tag === 'dynamics' && d.children[0]) pend.dyn = d.children[0].tag === 'other-dynamics' ? d.children[0].text : d.children[0].tag;
            else if (d.tag === 'rehearsal') { const t = d.text.trim(); if (t) M.mark = t; } else if (d.tag === 'segno') M.segno = true; else if (d.tag === 'coda') { if (/to/i.test(x.val('words') || '')) M.toCoda = true; else M.coda = true; } else if (d.tag === 'wedge') {
              if (d.attrs.type === 'stop') { if (last) last.hpe = true; } else pend.hp = d.attrs.type === 'crescendo' ? '<' : '>';
            } else if (d.tag === 'octave-shift') {
              const st = (x.num('staff') || 1) - 1;
              ott[st] = d.attrs.type === 'stop' ? 0 : (d.attrs.type === 'down' ? 1 : -1) * (+d.attrs.size || 8);
            } else if (d.tag === 'metronome') {
              const b = TYPES[d.val('beat-unit')] || 4; const dot = d.get('beat-unit-dot') ? 1.5 : 1; const pmn = parseFloat(d.val('per-minute'));
              if (pmn && (!M.tempo || (M.tempo.at || 0) === (later().at || 0))) M.tempo = { ...later(), ...(M.tempo || {}), bpm: Math.round(pmn * (4 / b) * dot), unit: b, dot: dot > 1 ? 1 : 0, per: pmn };
            } else if (d.tag === 'words') {
              const w = d.text.trim(); if (!w) continue;
              if (/^d\.?\s*c\.?|da capo/i.test(w)) M.jump = 'dc'; else if (/^d\.?\s*s\.?|dal segno/i.test(w)) M.jump = 'ds'; else if (/^fine$/i.test(w)) M.fine = true; else if (/^to coda/i.test(w)) M.toCoda = true; else pend.text = pend.text ? pend.text + ' ' + w : w;
              if (/coda/i.test(w) && M.jump) M.jumpText = w;
            }
          }
        } else if (x.tag === 'barline') {
          const r = x.get('repeat'); if (r?.attrs.direction === 'forward') M.rs = true; if (r?.attrs.direction === 'backward') M.re = +r.attrs.times || 2;
          const e = x.get('ending');
          if (e?.attrs.type === 'start') volta.cur = (e.attrs.number || '1').split(/[ ,]+/).map(Number).filter(Boolean);
          if (volta.cur) M.volta = volta.cur;
          if (e && e.attrs.type !== 'start') volta.cur = null;
          const bs = x.val('bar-style'); if (x.attrs.location === 'middle') { if (/dashed|dotted/.test(bs || '') && pos > 0) { const at = Math.round(pos); if (!M.dash?.includes(at)) (M.dash ||= []).push(at); } continue; } if (!r && bs === 'light-light') M.bar = 'double'; if (!r && (bs === 'light-heavy' || bs === 'heavy-heavy')) M.bar = 'final';
          if (x.get('segno')) M.segno = true; if (x.get('coda')) M.coda = true;
        } else if (x.tag === 'note') {
          const st = (x.num('staff') || 1) - 1; const grace = !!x.get('grace'); const dticks = grace ? 0 : ((x.num('duration') || 0) * PPQ) / div;
          const chord = !!x.get('chord'); const rest = x.get('rest');
          const pitch = readPitch(x, ott[st]);
          if (chord && last && !rest) {
            if (pitch) { last.p.push(pitch); if (x.all('tie').some((t) => t.attrs.type === 'start')) last.tie = true; readNot(x, last); mark(x, last); }
            continue;
          }
          const v = getV(x.val('voice') || '1', st);
          if (pos > v.pos + 1 && !grace) for (const d of splitTicks(pos - v.pos)) v.ev.push(newEvent({ k: 'r', dur: d, hid: true }));
          const ev = newEvent({ k: rest ? 'r' : 'n', p: rest || !pitch ? [] : [pitch] });
          const type = x.val('type');
          if (rest && (rest.attrs.measure === 'yes' || (!type && Math.abs(dticks - timeTicks(time)) < 2))) { ev.full = true; ev.dur = { b: 1, d: 0 }; } else {
            const tm = x.get('time-modification'); const dots = x.all('dot').length;
            if (type && TYPES[type]) ev.dur = { b: TYPES[type], d: dots }; else ev.dur = ticksToDur(dticks) || splitTicks(dticks)[0] || { b: 4, d: 0 };
            if (tm) ev.dur.t = { n: tm.num('actual-notes') || 3, m: tm.num('normal-notes') || 2 };
          }
          if (grace) ev.gr = x.get('grace').attrs.slash === 'yes' ? 'a' : 'p';
          if (ott[st]) ev.ott = ott[st];
          if (x.get('unpitched') || x.val('notehead') === 'x') ev.x = true;
          if (x.val('stem') === 'up') ev.stem = 1; else if (x.val('stem') === 'down') ev.stem = -1;
          if (x.all('tie').some((t) => t.attrs.type === 'start')) ev.tie = true;
          const ly = x.get('lyric'); if (ly?.val('text')) ev.lyr = ly.val('text') + (['begin', 'middle'].includes(ly.val('syllabic')) ? '-' : '');
          const bm = x.all('beam').find((q) => (q.attrs.number || '1') === '1')?.text.trim(); if (bm && !chord) joins.set(ev.id, bm !== 'begin'); else if (ev.k === 'n' && ev.dur.b >= 8 && !grace) alone.push(ev.id);
          readNot(x, ev); mark(x, ev);
          if (pend.clef?.[st]) { ev.clef = pend.clef[st]; delete pend.clef[st]; }
          if (pend.dyn) ev.dyn = pend.dyn; if (pend.hp) ev.hp = pend.hp; if (pend.text) ev.text = pend.text;
          pend = pend.clef && Object.keys(pend.clef).length ? { clef: pend.clef } : {};
          v.ev.push(ev); last = ev; if (!grace) { pos += dticks; v.pos = pos; }
        }
      }
      function mark(x, ev) {
        const c = x.comments.find((s) => s.startsWith('imgpos')); if (!c) return;
        const [ix, iy] = c.slice(7).split(',').map(Number); ev.img ||= [page, ix, iy];
        const k = conf.get(`${ix},${iy}`); if (!k) return;
        const worst = Math.min(...k.c);
        if (worst < minConf) {
          const what = k.c[0] === worst ? 'Notenwert' : k.c[1] === worst ? 'Tonhöhe' : 'Vorzeichen';
          if (!ev.uns || ev.uns.c > worst) ev.uns = { why: `${what} unsicher gelesen (${Math.round(worst * 100)} %)`, c: worst };
        }
      }
      pm.v = [...voices.entries()].sort((a, b) => a[1].st - b[1].st || a[0].localeCompare(b[0], 'de', { numeric: true })).map(([, v]) => ({ st: v.st, ev: v.ev }));
      for (let st = 0; st < part.staves; st++) if (!pm.v.some((v) => v.st === st)) { pm.v.push({ st, ev: [newEvent({ k: 'r', full: true, dur: { b: 1, d: 0 } })] }); pm.v.sort((a, b) => a.st - b.st); }
    });
    function readNot(x, ev) {
      for (const n of x.all('notations')) for (const c of n.children) {
        if (c.tag === 'slur') {
          const k = c.attrs.number || 1;
          if (c.attrs.type === 'start') { ev.sl = (ev.sl || 0) + 1; slurs[k] = 1; } else if (c.attrs.type === 'stop' && slurs[k]) { ev.se = (ev.se || 0) + 1; slurs[k] = 0; }
        } else if (c.tag === 'tied' && c.attrs.type === 'start') ev.tie = true;
        else if (c.tag === 'articulations') for (const a of c.children) { if (!ARTS[a.tag]) noteLost(score, now, a.tag); if (ARTS[a.tag]) addArt(ev, ARTS[a.tag]); if (a.tag === 'breath-mark') ev.br = true; } else if (c.tag === 'ornaments') { for (const a of c.children) if (ORN[a.tag]) ev.orn = ORN[a.tag]; else if (a.tag === 'tremolo' && (a.attrs.type || 'single') === 'single' && +a.text.trim() >= 1 && +a.text.trim() <= 4 && ev.k === 'n') ev.rep = +a.text.trim(); else noteLost(score, now, a.tag); } else if (c.tag === 'technical') { for (const a of c.children) noteLost(score, now, a.tag); } else if (c.tag === 'fermata') ev.ferm = true; else if (c.attrs.type !== 'stop') noteLost(score, now, c.tag);
      }
    }
  }
  // Fehlende Takte einzelner Stimmen auffüllen
  for (const p of score.parts) {
    while (p.m.length < score.measures.length) p.m.push({ v: [{ st: 0, ev: [newEvent({ k: 'r', full: true, dur: { b: 1, d: 0 } })] }] });
    if (!p.clefs.length) p.clefs = [{ s: 'G', l: 2 }]; for (let i = 0; i < p.staves; i++) p.clefs[i] ||= { s: i ? 'F' : 'G', l: i ? 4 : 2 };
  }
  groupTuplets(score); dedupe(score);
  detectPickup(score); renumber(score);
  // Balken aus der Datei zeigen die Gruppen in 5/8, 7/8 …
  if (joins.size) { for (const id of alone) joins.set(id, false); takeBeams(score, joins); score.gbRead = true; }
  return score;
}
const addArt = (ev, a) => { ev.art = [...new Set([...(ev.art || []), a])]; };
function readPitch(x, ott) {
  const p = x.get('pitch'); if (p) {
    let r = { s: p.val('step'), a: Math.round(p.num('alter') || 0), o: p.num('octave') };
    if (ott) r = fromStepIndex(stepIndex(r) - (Math.sign(ott) * (Math.abs(ott) === 15 ? 14 : 7)), r.a); // MusicXML speichert bei Oktavzeichen den klingenden Ton
    return r;
  }
  const u = x.get('unpitched'); return u ? { s: u.val('display-step') || 'B', a: 0, o: u.num('display-octave') ?? 4 } : null;
}
/** Wiederholte Tonart-, Takt- und Schlüsselangaben gleicher Art entfernen */
function dedupe(score) {
  let t = null; for (const m of score.measures) { if (m.time && t && m.time.b === t.b && m.time.bt === t.bt) delete m.time; if (m.time) t = m.time; }
  for (const p of score.parts) {
    let k; const c = p.clefs.slice();
    for (const m of p.m) {
      if (m.key !== undefined && m.key === k) delete m.key; if (m.key !== undefined) k = m.key;
      for (const st of Object.keys(m.clef || {})) { if (JSON.stringify(m.clef[st]) === JSON.stringify(c[st])) delete m.clef[st]; else c[st] = m.clef[st]; }
      if (m.clef && !Object.keys(m.clef).length) delete m.clef;
      for (const v of m.v) for (const e of v.ev) if (e.clef) { if (JSON.stringify(e.clef) === JSON.stringify(c[v.st])) delete e.clef; else c[v.st] = e.clef; }
    }
  }
}
/** Ordnet aufeinanderfolgende Noten gleicher Unterteilung zu Gruppen (Triole, Quintole …). */
export function groupTuplets(score) {
  for (const p of score.parts) for (const m of p.m) for (const v of m.v) {
    let g = null; let sum = 0; let unit = 0;
    for (const e of v.ev) {
      if (e.gr) continue;
      const t = e.dur.t; if (!t || e.full) { g = null; continue; }
      const d = eventTicks(e, 0);
      if (!g || g.n !== t.n) { g = { n: t.n, id: uid('t') }; sum = 0; unit = d; }
      e.dur.t.g = g.id; sum += d; unit = Math.min(unit, d);
      // voll, sobald ein Vielfaches von n kleinsten Werten erreicht ist
      const r = sum / (unit * t.n); if (Math.abs(r - Math.round(r)) < 1e-6) g = null;
    }
  }
}
/** Erster Takt kürzer als die Taktart → Auftakt */
function detectPickup(score) {
  const m = score.measures[0]; if (!m || m.pickup) return;
  for (const p of score.parts) for (const v of p.m[0].v) {
    // homr und andere Programme füllen den Auftakt teils mit unsichtbaren Pausen auf
    while (v.ev.length > 1 && v.ev[0].hid) v.ev.shift();
  }
  const bad = checkMeasures(score).filter((c) => c.mi === 0);
  if (bad.length && bad.every((c) => c.have < c.want)) {
    m.pickup = true;
  }
}

/** Balkenangaben für Takte, in denen von Hand getrennt oder verbunden wurde; sonst setzt sie das andere Programm selbst */
function handBeams(v, time, bar, g) {
  const own = g && time.bt >= 8; const out = new Map(); if (!own && !v.ev.some((e) => e.bm)) return out; const starts = []; if (own) { let x = 0; for (const n of g) { starts.push((x * PPQ * 4) / time.bt); x += n; } } const unit = time.bt >= 8 && time.b % 3 === 0 ? (PPQ * 12) / time.bt : PPQ; const runs = []; let at = 0; let prev = null;
  for (const e of v.ev) { if (e.gr) continue; const can = e.k === 'n' && !e.full && e.dur.b >= 8; const beat = own ? starts.filter((x) => x <= at + 1).length : Math.floor((at + 1) / unit); if (!can) prev = null; else { if (prev && (e.bm === 'j' || (e.bm !== 's' && beat === prev.beat))) runs[runs.length - 1].push(e); else runs.push([e]); prev = { beat }; } at += eventTicks(e, bar); }
  for (const r of runs) if (r.length > 1) r.forEach((e, i) => out.set(e.id, i ? (i === r.length - 1 ? 'end' : 'continue') : 'begin')); return out;
}
/** Notenmodell → MusicXML 4.0 */
export function exportMusicXml(score, { sounding = false } = {}) {
  void sounding; const D = PPQ; const out = ['<?xml version="1.0" encoding="UTF-8"?>', '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">', '<score-partwise version="4.0">',
    `<work><work-title>${esc(score.title || '')}</work-title></work>`, score.subtitle ? `<movement-title>${esc(score.subtitle)}</movement-title>` : '', `<identification>${score.composer ? `<creator type="composer">${esc(score.composer)}</creator>` : ''}<encoding><software>Uebetool</software></encoding></identification>`, '<part-list>'];
  score.parts.forEach((p, i) => out.push(`<score-part id="P${i + 1}"><part-name>${esc(p.name)}</part-name></score-part>`)); out.push('</part-list>');
  score.parts.forEach((p, pi) => {
    out.push(`<part id="P${pi + 1}">`); const ctx = contexts(score, p); const metre = groupsOf(score, ctx); const ott = {}; let slurNo = 0; const loose = Array.from({ length: Math.max(...p.m.map((m) => m.v.length)) }, (_, i) => openSlurs(p, i));
    score.measures.forEach((m, mi) => {
      const pm = p.m[mi]; const bar = timeTicks(ctx[mi].time);
      out.push(`<measure number="${m.n}"${m.pickup || m.irr ? ' implicit="yes"' : ''}>`);
      if (m.page) out.push('<print new-page="yes"/>'); else if (m.sys) out.push('<print new-system="yes"/>');
      const nv = score.measures[mi - 1]; void nv;
      if (m.rs || (m.volta && String(m.volta) !== String(score.measures[mi - 1]?.volta))) out.push(`<barline location="left">${m.rs ? '<bar-style>heavy-light</bar-style>' : ''}${m.volta && String(m.volta) !== String(score.measures[mi - 1]?.volta) ? `<ending number="${m.volta.join(',')}" type="start"/>` : ''}${m.rs ? '<repeat direction="forward"/>' : ''}</barline>`);
      const a = []; if (!mi) a.push(`<divisions>${D}</divisions>`);
      if (!mi || pm.key !== undefined) a.push(`<key><fifths>${pm.key ?? 0}</fifths></key>`);
      if (!mi || m.time) a.push(`<time${ctx[mi].time.sym ? ` symbol="${ctx[mi].time.sym}"` : ''}><beats>${ctx[mi].time.b}</beats><beat-type>${ctx[mi].time.bt}</beat-type></time>`);
      if (!mi && p.staves > 1) a.push(`<staves>${p.staves}</staves>`);
      const cl = !mi ? { ...p.clefs, ...(pm.clef || {}) } : pm.clef; if (cl) for (const [st, c] of Object.entries(cl)) a.push(clefXml(c, +st));
      if (!mi && p.tr) { const oc = Math.trunc(p.tr / 12); const ch = p.tr - oc * 12; a.push(`<transpose><diatonic>${[0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6][Math.abs(ch)] * Math.sign(ch)}</diatonic><chromatic>${ch}</chromatic>${oc ? `<octave-change>${oc}</octave-change>` : ''}</transpose>`); }
      if (a.length) out.push(`<attributes>${a.join('')}</attributes>`);
      if (!pi && m.tempo) out.push(`<direction placement="above"><direction-type><metronome><beat-unit>${TYPE_OF[m.tempo.unit || 4]}</beat-unit>${m.tempo.dot ? '<beat-unit-dot/>' : ''}<per-minute>${m.tempo.per || m.tempo.bpm}</per-minute></metronome></direction-type>${m.tempo.at ? `<offset>${Math.round(m.tempo.at)}</offset>` : ''}<sound tempo="${m.tempo.bpm}"/></direction>`);
      if (!pi && m.mark) out.push(`<direction placement="above"><direction-type><rehearsal>${esc(m.mark)}</rehearsal></direction-type></direction>`);
      if (m.segno) out.push('<direction placement="above"><direction-type><segno/></direction-type><sound segno="1"/></direction>');
      if (m.coda) out.push('<direction placement="above"><direction-type><coda/></direction-type><sound coda="1"/></direction>');
      pm.v.forEach((v, vi) => {
        let len = 0; const vn = vi + 1; const alt = {}; const beams = handBeams(v, ctx[mi].time, bar, metre[mi]?.g);
        v.ev.forEach((e, ei) => {
          if (e.clef) out.push(`<attributes>${clefXml(e.clef, v.st)}</attributes>`);
          const st = p.staves > 1 ? `<staff>${v.st + 1}</staff>` : ''; const dir = (x) => out.push(`<direction placement="below"><direction-type>${x}</direction-type>${st}</direction>`);
          const o = e.k === 'n' ? e.ott || 0 : ott[v.st] || 0;
          if (o !== (ott[v.st] || 0)) { if (ott[v.st]) dir(`<octave-shift type="stop" size="${Math.abs(ott[v.st])}"/>`); if (o) dir(`<octave-shift type="${o > 0 ? 'down' : 'up'}" size="${Math.abs(o)}"/>`); ott[v.st] = o; }
          if (e.dyn) dir(`<dynamics>${/^(p|pp|ppp|f|ff|fff|mp|mf|sf|sfz|fp|fz|rf|sfp)$/.test(e.dyn) ? `<${e.dyn}/>` : `<other-dynamics>${esc(e.dyn)}</other-dynamics>`}</dynamics>`);
          if (e.hp) dir(`<wedge type="${e.hp === '<' ? 'crescendo' : 'diminuendo'}"/>`);
          if (e.text) out.push(`<direction placement="above"><direction-type><words>${esc(e.text)}</words></direction-type>${st}</direction>`);
          if (!vi && !e.gr && m.dash?.some((x) => Math.abs(x - len) <= 2)) out.push('<barline location="middle"><bar-style>dashed</bar-style></barline>');
          const d = Math.round(eventTicks(e, bar)); len += d;
          const list = e.k === 'n' && e.p.length ? e.p : [null];
          list.forEach((pp, k) => {
            const n = ['<note>']; if (e.gr) n.push(`<grace${e.gr === 'a' ? ' slash="yes"' : ''}/>`); if (k) n.push('<chord/>');
            if (!pp) n.push(e.full ? '<rest measure="yes"/>' : '<rest/>'); else if (e.x) n.push(`<unpitched><display-step>${pp.s}</display-step><display-octave>${pp.o}</display-octave></unpitched>`);
            else { const oo = pp.o + ottavaSemis(e) / 12; n.push(`<pitch><step>${pp.s}</step>${pp.a ? `<alter>${pp.a}</alter>` : ''}<octave>${oo}</octave></pitch>`); }
            if (!e.gr) n.push(`<duration>${d}</duration>`);
            const prevTie = pp && tiedFrom(p, mi, vi, ei, pp); if (prevTie) n.push('<tie type="stop"/>'); if (pp && e.tie) n.push('<tie type="start"/>');
            n.push(`<voice>${vn}</voice>`); if (!e.full) { n.push(`<type>${TYPE_OF[e.dur.b]}</type>`, '<dot/>'.repeat(e.dur.d || 0)); }
            if (pp && !e.x) { const key = pp.s + pp.o; const cur = alt[key] ?? keyAlter(ctx[mi].key, pp.s); if (cur !== pp.a && !prevTie) { n.push(`<accidental>${{ '-2': 'flat-flat', '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp' }[pp.a]}</accidental>`); alt[key] = pp.a; } }
            if (e.dur.t && !e.full) n.push(`<time-modification><actual-notes>${e.dur.t.n}</actual-notes><normal-notes>${e.dur.t.m}</normal-notes></time-modification>`);
            if (e.x) n.push('<notehead>x</notehead>'); n.push(st); const bm = !k && beams.get(e.id); if (bm) n.push(`<beam number="1">${bm}</beam>`);
            const N = []; if (prevTie) N.push('<tied type="stop"/>'); if (pp && e.tie) N.push('<tied type="start"/>');
            if (!k) {
              for (let q = 0; q < (e.se || 0); q++) { N.push(`<slur type="stop" number="${Math.max(1, slurNo)}"/>`); slurNo = Math.max(0, slurNo - 1); } for (let q = 0; q < (e.sl || 0) - (loose[vi].get(e) || 0); q++) N.push(`<slur type="start" number="${++slurNo}"${e.sp && Object.values(e.sp)[0]?.u ? ` placement="${Object.values(e.sp)[0].u > 0 ? 'above' : 'below'}"` : ''}/>`);
              const g = e.dur.t?.g; if (g && !e.gr) { if (v.ev[ei - 1]?.dur.t?.g !== g) N.push(`<tuplet type="start" bracket="yes"${e.dur.t.pos ? ` placement="${e.dur.t.pos > 0 ? 'above' : 'below'}"` : ''}/>`); if (v.ev[ei + 1]?.dur.t?.g !== g) N.push('<tuplet type="stop"/>'); }
              const ar = (e.art || []).map((x) => ({ staccato: 'staccato', staccatissimo: 'staccatissimo', tenuto: 'tenuto', accent: 'accent', marcato: 'strong-accent', portato: 'detached-legato' }[x])).filter(Boolean).map((x) => `<${x}/>`); if (e.br) ar.push('<breath-mark/>');
              if (e.rep && e.k === 'n') N.push(`<ornaments><tremolo type="single">${e.rep}</tremolo></ornaments>`);
              if (e.orn) N.push(`<ornaments><${{ trill: 'trill-mark', turn: 'turn', mordent: 'mordent', prall: 'inverted-mordent' }[e.orn]}/></ornaments>`);
              if (ar.length) N.push(`<articulations>${ar.join('')}</articulations>`); if (e.ferm) N.push('<fermata/>');
            }
            if (N.length) n.push(`<notations>${N.join('')}</notations>`);
            if (e.lyr && !k) n.push(`<lyric><syllabic>${e.lyr.endsWith('-') ? 'begin' : 'single'}</syllabic><text>${esc(e.lyr.replace(/-$/, ''))}</text></lyric>`);
            out.push(n.join('') + '</note>');
          });
          if (e.hpe) dir('<wedge type="stop"/>');
        });
        if (vi < pm.v.length - 1 && len) out.push(`<backup><duration>${len}</duration></backup>`);
      });
      const words = (w, s) => out.push(`<direction placement="above"><direction-type><words>${w}</words></direction-type><sound ${s}/></direction>`);
      if (m.toCoda) words('To Coda', 'tocoda="1"'); if (m.fine) words('Fine', 'fine="yes"'); if (m.jump) words(esc(m.jumpText || (m.jump === 'dc' ? 'D.C.' : 'D.S.')), m.jump === 'dc' ? 'dacapo="yes"' : 'dalsegno="1"');
      const vend = m.volta && String(m.volta) !== String(score.measures[mi + 1]?.volta);
      const lastM = mi === score.measures.length - 1;
      if (m.re || vend || m.bar || lastM) out.push(`<barline location="right"><bar-style>${m.re || m.bar === 'final' || (lastM && !m.bar) ? 'light-heavy' : m.bar === 'double' ? 'light-light' : 'regular'}</bar-style>${vend ? `<ending number="${m.volta.join(',')}" type="${m.re ? 'stop' : 'discontinue'}"/>` : ''}${m.re ? `<repeat direction="backward"${m.re > 2 ? ` times="${m.re}"` : ''}/>` : ''}</barline>`);
      out.push('</measure>');
    });
    out.push('</part>');
  });
  out.push('</score-partwise>'); return out.join('\n');
}
const clefXml = (c, st) => `<clef number="${st + 1}"><sign>${c.s === 'P' ? 'percussion' : c.s}</sign>${c.s === 'P' ? '' : `<line>${c.l}</line>`}${c.o ? `<clef-octave-change>${c.o}</clef-octave-change>` : ''}</clef>`;
export function tiedFrom(part, mi, vi, ei, p) {
  let a = part.m[mi].v[vi].ev; let i = ei - 1;
  while (i >= 0 && a[i].gr) i--;
  if (i < 0) { a = part.m[mi - 1]?.v[vi]?.ev; if (!a) return false; i = a.length - 1; }
  const e = a[i]; return !!(e && e.tie && e.p.some((q) => q.s === p.s && q.o === p.o && q.a === p.a));
}
