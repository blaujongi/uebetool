// Kalibrierung zum Klangvergleich, alles freiwillig: eigene Skala eichen, blind prüfen, Messung prüfen
import { h, fill, icon, select, dialog, confirmBox, toast } from './dom.js'; import { uid } from '../core/model.js'; import { RATINGS, blindOrder, blindResult, checkDrift } from '../practice/klang.js';
const SIGN = { 4: '++', 3: '+', 2: '−', 1: '−−' }; const WORD = { 4: 'sehr gut', 3: 'gut', 2: 'geht so', 1: 'schwach' }; const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1]);
/** k: { data(), save(), draw(), title(it), kind(), name(midi), got(it, midi), find(id), record(it), need(), open(it) } */
export function calibration(k) {
  const anchor = (it) => { const a = k.data().anker; return !a || !k.find(a.gut) || !k.find(a.schwach) ? null : a.gut === it.id ? 4 : a.schwach === it.id ? 1 : null; };
  /** Eindruck mit geeichtem Gesamt; der eingetragene bleibt unverändert gespeichert */
  const view = (it) => { const v = anchor(it); return v === null ? it.eindruck : { ...(it.eindruck || Object.fromEntries(RATINGS.map((r) => [r, [null, null, null]]))), gesamt: v }; };
  const scale = () => { const a = k.data().anker; const g = a && k.find(a.gut); const s = a && k.find(a.schwach); return g && s ? `++ ist wie ${k.title(g)}, −− wie ${k.title(s)}.` : ''; };
  const drift = () => { const D = k.data(); const c = D.kontrolle; const it = c && k.find(c.id); if (!it) return null; const n = D.tones.filter((t) => (c.takes[t.midi] || []).length); if (!n.length) return null; const R = checkDrift(D.tones.map((t) => ({ midi: t.midi, a: k.got(it, t.midi), b: k.got(c, t.midi) }))); return R.length ? { it, R, bad: R.filter((r) => !r.ok), part: n.length < D.tones.length, old: !!c.alt } : null; };
  const blind = () => { const b = k.data().blind; const r = b && blindResult(b.runs, Object.fromEntries(k.data().items.map((i) => [i.id, k.open(i)]))); return r && k.find(r.twice) ? r : null; };
  /** Kurzer Hinweis für die Rangliste, nur wenn sich die Bedingungen geändert haben */
  const warning = () => { const d = drift(); return d && !d.old && d.bad.length ? `${k.title(d.it)} klang am Ende anders (${list(d.bad.map((r) => k.name(r.midi)))}). Messungen nur bedingt vergleichbar.` : ''; };
  const verdict = (r) => ({ gleich: 'Beide Male gleich beurteilt. Das spricht für ein verlässliches Urteil.', nah: 'Eine Stufe Unterschied. Eng beieinander liegende Plätze sind damit unsicher.', weit: `${r.diff} Stufen Unterschied. Verlass dich bei der Reihenfolge weniger auf den Eindruck.` })[r.level];
  async function menu() {
    const D = k.data(); const two = D.items.length > 1; const d = drift(); const b = blind();
    const r = await dialog('Kalibrieren', (c) => { const row = (key, ic, t, sub) => h('button.kwahl', { disabled: !two && key !== 'messung', onclick: () => c(key) }, icon(ic), h('span', h('b', t), h('small', sub)));
      return h('div.col.keind', h('p.small.mut', 'Alles freiwillig, jeder Schritt geht einzeln.'), row('skala', 'star', 'Deine Skala eichen', scale() || `Bestes und schwächstes festlegen`), row('blind', 'loop', 'Blind prüfen', b ? `Zuletzt: ${b.diff === 0 ? 'beide Male gleich' : b.diff === 1 ? '1 Stufe Unterschied' : `${b.diff} Stufen Unterschied`}` : 'Zu zweit, eines kommt doppelt'), row('messung', 'mic', 'Messung prüfen', d ? `Zuletzt: ${d.old ? 'älter als die letzte Aufnahme' : d.bad.length ? 'deutlich verändert' : 'unverändert'}` : `${k.title(D.items[0])} am Ende noch einmal spielen`), h('div.act', h('button', { onclick: () => c() }, 'Schließen'))); });
    if (r === 'skala') return askScale(); if (r === 'blind') return askBlind(); if (r === 'messung') return askDrift();
  }
  async function askScale() {
    const D = k.data(); const val = (it) => k.open(it) ?? 2.5; const S = [...D.items].sort((a, b) => val(b) - val(a)); let g = k.find(D.anker?.gut)?.id || S[0].id; let s = k.find(D.anker?.schwach)?.id || S[S.length - 1].id; const opts = D.items.map((i) => [i.id, k.title(i)]);
    const r = await dialog('Deine Skala eichen', (c) => { const msg = h('p.small', { style: 'color:var(--bad)', 'aria-live': 'polite' }); return h('div.col.keind', h('p.small.mut', 'Spiele beide noch einmal an und lege sie als Enden deiner Skala fest. Alles andere beurteilst du dazwischen.'), h('label.f', '++ sehr gut: das beste', select('', opts, g, (v) => { g = v; msg.textContent = ''; })), h('label.f', '−− schwach: das schwächste', select('', opts, s, (v) => { s = v; msg.textContent = ''; })), msg, D.anker ? h('button', { onclick: () => c('weg') }, 'Eichung aufheben') : null, h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'), h('button.pri', { onclick: () => { if (g === s) { msg.textContent = 'Bitte zwei verschiedene wählen.'; return; } c('ok'); } }, 'Festlegen'))); });
    if (!r) return; if (r === 'weg') delete D.anker; else D.anker = { gut: g, schwach: s }; await k.save(); k.draw(); toast(r === 'weg' ? 'Eichung aufgehoben' : `Geeicht: ${scale()}`);
  }
  async function askBlind() {
    const D = k.data(); const L = blindOrder(D.items.map((i) => i.id)); const ids = new Set(L); const runs = [];
    const r = await dialog('Blind prüfen', (c) => {
      const box = h('div.col.keind'); const quit = async () => { if (!runs.length || await confirmBox('Blindprobe abbrechen?', 'Die bisherigen Urteile gehen verloren.', 'Abbrechen und verwerfen')) c(); }; const step = () => h('p.small.mut', `Durchgang ${runs.length + 1} von ${L.length}`); const act = (...x) => h('div.act', h('button', { onclick: quit }, 'Abbrechen'), ...x);
      const intro = () => fill(box, h('p', 'Du brauchst eine zweite Person. Sie sieht, was dran ist, reicht es dir und verrät nichts.'), h('ul.small', h('li', `${ids.size} verschiedene, eines davon kommt doppelt. ${L.length} Durchgänge.`), h('li', 'Beschriftungen abdecken oder wegsehen.'), h('li', 'Jedes Mal dieselbe kurze Stelle spielen.'), D.kind === 'saiten' ? h('li', 'Bei Saiten geht das nur mit mehreren bespannten Instrumenten.') : null, D.items.length > ids.size ? h('li', `Zufällig ausgewählt aus ${D.items.length}.`) : null), act(h('button.pri', { onclick: give }, 'Beginnen')));
      const give = () => fill(box, step(), h('p', 'Gib das Gerät der zweiten Person.'), act(h('button.pri', { onclick: show }, 'Zeigen, was dran ist')));
      const show = () => fill(box, step(), h('div.kblind', k.title(k.find(L[runs.length]))), h('p', 'Nur für die zweite Person. Reichen, verbergen, Gerät zurückgeben.'), act(h('button.pri', { onclick: judge }, 'Verbergen')));
      const judge = () => { let v = null; const go = h('button.pri', { disabled: true, onclick: () => { runs.push({ id: L[runs.length], v }); if (runs.length === L.length) c('fertig'); else give(); } }, 'Weiter'); const pal = h('div.kpal', { role: 'group', 'aria-label': 'Dein Urteil' }); const redraw = () => fill(pal, [4, 3, 2, 1].map((n) => h('button.s' + n + (n === v ? '.on' : ''), { 'aria-pressed': String(n === v), onclick: () => { v = n; go.disabled = false; redraw(); } }, h('b', SIGN[n]), WORD[n]))); redraw(); fill(box, step(), h('p', 'Spiele und urteile, ohne nachzusehen.'), scale() ? h('p.small.mut', 'Ordne es zwischen deinem besten (++) und deinem schwächsten (−−) ein.') : null, pal, act(go)); };
      intro(); return box;
    }, { keep: true });
    if (r !== 'fertig') return; D.blind = { at: Date.now(), runs }; await k.save(); await blindView(); k.draw();
  }
  async function blindView() {
    const r = blind(); if (!r) return; const cell = (v) => { const n = Math.round(v); return h('span.kst.s' + n, { 'aria-label': WORD[n] }, SIGN[n]); }; const t = k.title(k.find(r.twice)); const rows = Object.entries(r.by).filter(([id]) => k.find(id)).map(([id, v]) => { const o = k.open(k.find(id)); return h('tr', h('td.b', k.title(k.find(id))), h('td', o === null ? '–' : cell(o)), h('td', v.map(cell))); });
    await dialog('Ergebnis der Blindprobe', (c) => h('div.col.keind', h('div.kteil' + (r.level === 'weit' ? '' : '.gut'), h('h3', `${t} kam doppelt`), h('p', verdict(r))), h('table.krk.kbt', h('tr', h('th'), h('th', 'Offen'), h('th', 'Blind')), rows), h('p.small.mut', `${r.off !== null && r.off >= 1 ? 'Blind urteilst du deutlich anders als mit Hinsehen. ' : ''}Ein Paar kann auch zufällig passen. Wiederhole die Probe an einem anderen Tag. Die Rangliste ändert sich dadurch nicht.`), h('div.act', h('button.pri', { onclick: () => c() }, 'Fertig'))));
  }
  async function askDrift() {
    const D = k.data(); const s = D.items[0]; const have = D.kontrolle?.id === s.id && !D.kontrolle.alt ? D.kontrolle : null; const missing = have && D.tones.some((t) => (have.takes[t.midi] || []).length < k.need()); if (have && !missing) { if (!await driftView(true)) return; }
    if (!D.tones.some((t) => k.got(s, t.midi))) return toast(`${k.title(s)} ist noch nicht gemessen.`);
    const c = missing ? have : { id: s.id, uid: uid('kt'), kontrolle: true, name: `${k.title(s)} noch einmal`, at: Date.now(), takes: {} }; if (await k.record(c)) { await driftView(false); k.draw(); }
  }
  /** true: noch einmal messen */
  async function driftView(again) {
    const d = drift(); if (!d) return again; const t = k.title(d.it); const line = (r) => [r.cents !== null ? `${Math.round(Math.abs(r.cents))} Cent ${r.cents > 0 ? 'höher' : 'tiefer'}` : null, r.level !== null ? `deutlich ${r.level > 0 ? 'lauter' : 'leiser'} gespielt` : null, r.tint ? 'Obertöne verändert' : null].filter(Boolean);
    return dialog('Ergebnis der Kontrolle', (c) => h('div.col.keind', h('div.kteil' + (d.bad.length ? '' : '.gut'), h('h3', d.bad.length ? `${t} klingt jetzt anders` : `${t} klingt wie am Anfang`), h('p', d.bad.length ? 'Die Messungen dieses Vergleichs sind nur bedingt vergleichbar.' : 'Die Messungen dieses Vergleichs passen zusammen.')), d.bad.length ? h('ul', d.bad.map((r) => h('li', `${k.name(r.midi)}: ${list(line(r))}`))) : null, d.bad.length ? h('p.small.mut', 'Mögliche Gründe: Platz oder Abstand, Lautstärke, Temperatur, Ermüdung oder das Material selbst.') : null, h('div.act', h('button', { onclick: () => c(true) }, 'Noch einmal messen'), h('button.pri', { onclick: () => c(false) }, 'Fertig'))));
  }
  return { menu, view, anchor, scale, warning, blind, verdict };
}
