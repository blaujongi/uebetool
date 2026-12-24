import { checkMeasures, clone, renumber, newEvent, contexts, eventTicks, timeTicks, keyAlter, PPQ } from './model.js';
/** Hängt eine weitere Seite an. Fehlt dort die Taktart, gilt die der vorigen Seite, wenn sie besser passt. */
export function appendPage(a, b) {
  const lastTime = contexts(a, a.parts[0]).at(-1).time; const own = b.measures[0].time; if (own && (own.b !== lastTime.b || own.bt !== lastTime.bt)) { const c = clone(b); c.measures[0].time = clone(lastTime); c.measures[0].pickup = false; const d = clone(b); d.measures[0].pickup = false; if (checkMeasures(c).length <= checkMeasures(d).length) b = c; }
  b.measures[0].pickup = false; b.measures[0].page = true; if (b.measures[0].time && b.measures[0].time.b === lastTime.b && b.measures[0].time.bt === lastTime.bt) delete b.measures[0].time;
  const n = Math.max(a.parts.length, b.parts.length); let warn = null; if (a.parts.length !== b.parts.length) warn = `Seite mit ${b.parts.length} statt ${a.parts.length} Stimmen: Zuordnung bitte prüfen.`;
  const rest = () => ({ v: [{ st: 0, ev: [newEvent({ k: 'r', full: true, dur: { b: 1, d: 0 } })] }] });
  for (let i = 0; i < n; i++) {
    if (!a.parts[i]) { const p = clone(b.parts[i]); p.m = a.measures.map(rest); a.parts.push(p); }
    const pa = a.parts[i]; const pb = b.parts[i]; if (!pb) { pa.m.push(...b.measures.map(rest)); continue; }
    const c = contexts(a, pa).at(-1); pa.staves = Math.max(pa.staves, pb.staves); pb.clefs.forEach((cl, st) => { if (JSON.stringify(cl) !== JSON.stringify(c.clefs[st])) (pb.m[0].clef ||= {})[st] = cl; pa.clefs[st] ||= cl; }); if (pb.m[0].key === c.key) delete pb.m[0].key; pa.m.push(...pb.m);
    if (warn) pa.m[a.measures.length].v[0].ev[0].uns = { why: warn };
  }
  a.measures.push(...b.measures); renumber(a); return a;
}

/**
 * Fehlt auf dem Foto eine Taktart (oder wurde sie falsch gelesen), verraten sie die Notenlängen: Sind mindestens vier Takte hintereinander
 * in den Stimmen gleich lang, aber anders als angegeben, wird die passende Taktart gesetzt. Liefert die ergänzten Stellen.
 */
export function fillTimes(score) {
  const M = score.measures; const N = M.length; const alone = (v) => v.ev.length === 1 && v.ev[0].k === 'r' && (v.ev[0].full || (v.ev[0].dur.b === 1 && !v.ev[0].dur.d)); const near = (a, b) => Math.abs(a - b) <= 2; const was = contexts(score, score.parts[0]).map((c) => c.time);
  // Häufigste Länge je Takt; Pausentakte sagen nichts aus
  const len = M.map((m, mi) => { const c = []; for (const p of score.parts) for (const v of p.m[mi].v) { if (!v.ev.length || alone(v)) continue; const t = v.ev.reduce((a, e) => a + eventTicks(e, 0), 0); const x = c.find((q) => near(q.t, t)); if (x) x.n++; else c.push({ t, n: 1 }); } c.sort((a, b) => b.n - a.n); return c[0] && c[0].n * 2 > c.reduce((a, q) => a + q.n, 0) ? c[0].t : null; });
  const sig = (t, old) => { const q = t / PPQ; if (near(Math.round(q) * PPQ, t) && q >= 1.9 && q <= 7.1) return old.bt === 8 && Math.round(q) === 3 ? { b: 6, bt: 8 } : { b: Math.round(q), bt: 4 }; const e = Math.round(q * 2); return near((e * PPQ) / 2, t) && e >= 3 && e <= 15 ? { b: e, bt: 8 } : null; };
  const out = []; for (let i = 0; i < N; i++) {
    const L = len[i]; if (L === null || near(L, timeTicks(was[i]))) continue; let j = i; let good = 0; let odd = 0; let end = i; for (; j < N; j++) { if (j > i && M[j].time && near(timeTicks(M[j].time), len[j] ?? -9)) break; if (len[j] === null) continue; if (near(len[j], L)) { good++; end = j; } else if (++odd > Math.max(1, good * 0.25) || (len[j + 1] !== undefined && len[j + 1] !== null && !near(len[j + 1], L))) break; }
    const t = good >= 4 && sig(L, was[i]); if (!t) continue; while (end + 1 < N && len[end + 1] === null && !M[end + 1].time) end++; const back = was[end + 1];
    M[i].time = t; for (let k = i + 1; k <= end; k++) delete M[k].time; if (end + 1 < N && !M[end + 1].time) M[end + 1].time = clone(back); for (let k = i; k <= end; k++) for (const p of score.parts) for (const v of p.m[k].v) if (alone(v)) v.ev[0].full = true; out.push({ from: i, to: end, time: t }); i = end;
  } return out;
}

/** Vom Foto gelesener Satz mit mindestens drei Stimmen: Weicht die Tonart einer Stimme von der Mehrheit ab, war es ein Lesefehler. */
export function agreeKeys(score) {
  const P = score.parts; if (P.length < 3 || P.some((p) => (p.tr || 0) !== (P[0].tr || 0))) return 0; const had = P.map((p) => contexts(score, p).map((c) => c.key)); let n = 0;
  const want = P.map((_, pi) => score.measures.map((_m, mi) => { const c = new Map(); for (const k of had) c.set(k[mi], (c.get(k[mi]) || 0) + 1); const [k, x] = [...c].sort((a, b) => b[1] - a[1])[0]; return x * 2 > P.length ? k : had[pi][mi]; }));
  P.forEach((p, pi) => p.m.forEach((m, mi) => {
    const k = want[pi][mi]; const old = had[pi][mi]; if (mi ? k !== want[pi][mi - 1] : true) m.key = k; else delete m.key; if (k === old) return; n++;
    for (const st of new Set(m.v.map((v) => v.st))) { const own = new Set(); for (const v of m.v) if (v.st === st) for (const e of v.ev) if (e.k === 'n') for (const q of e.p) { const id = q.s + q.o; if (q.a !== keyAlter(old, q.s)) own.add(id); else if (!own.has(id)) q.a = keyAlter(k, q.s); } }
  })); return n;
}
