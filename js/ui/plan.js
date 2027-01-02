// Übeplan (Tag, Woche) und Übetagebuch mit denselben Kategorien
import { h, fill, icon, head, toast, dialog, confirmBox, fmtTime, num, select } from './dom.js'; import { voiceInput, stopDictation, withMic } from './voice.js'; import { celebrate, goalsView, rewardState } from './reward.js'; import { showResult } from './result.js';
import { all, del, setting, saveSetting } from '../store.js'; import { myInsts, profiles, isSheet } from '../data.js'; import { uid } from '../core/model.js'; import { timeData, KEY as ZEIT } from '../uebezeit.js';
import { rangeName, baseName } from '../core/naming.js'; import { CATS, dayKey, dayDate, addDays, weekOf, planned, practised, inOrder, byCategory, copyItems, diary, spread, timeline, clockAdd, sessionsOf, itemsIn } from '../core/plan.js';

const KEY = 'plan:'; const SES = 'planSession:'; const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const short = (k) => dayDate(k).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }); const weekday = (k) => DAYS[(dayDate(k).getDay() + 6) % 7];
const TITLE = { tag: 'Übeplan', woche: 'Übeplan', tagebuch: 'Übetagebuch', ziele: 'Ziele' };

export async function mount(root, tab = 'tag') {
  const days = {}; const frames = {}; const { metro } = await timeData(); for (const s of await all('settings')) if (s.id.startsWith(KEY)) days[s.id.slice(KEY.length)] = s.v; else if (s.id.startsWith(SES)) frames[s.id.slice(SES.length)] = sessionsOf(s.v);
  let cats = await setting('planKategorien', CATS); let run = await setting('planLauf', null); let told = false; let day = sessionStorage.getItem('planTag') || dayKey(); let only = '';
  const pieces = (await all('pieces')).sort((a, b) => b.updated - a.updated); const sessions = await all('sessions');
  let insts = await myInsts(); const profs = (await profiles()).map((p) => [p.id, p.name]); const instName = (id) => profs.find(([k]) => k === id)?.[1] || ''; let lastInst = await setting('planInstrument', insts[0]?.[0] || '');
  const body = h('div'); const title = head(TITLE[tab], 'list'); const items = (k = day) => days[k] || []; const hue = (id) => 'i.kat.k' + (cats.findIndex((c) => c.id === id) + 1);
  const save = async (k, list) => { days[k] = list; if (list.length) await saveSetting(KEY + k, list); else { delete days[k]; await del('settings', KEY + k); } };
  const ses = (k = day) => frames[k] || [];
  const saveFrames = async (k, v) => { if (v.length) { frames[k] = sessionsOf(v); await saveSetting(SES + k, frames[k]); } else { delete frames[k]; await del('settings', SES + k); } };
  const goDay = (k) => { day = k; sessionStorage.setItem('planTag', k); draw(); };

  /* ---------- Hinterlegte Noten: ein gespeichertes Stück, ganz oder ein Übeabschnitt ---------- */
  const pieceOf = (x) => x.piece && pieces.find((p) => p.id === x.piece); const secOf = (x) => x.sec && pieceOf(x)?.sections?.find((s) => s.id === x.sec);
  const noteName = (x) => { const p = pieceOf(x); if (!p) return ''; const s = secOf(x); return s ? `${baseName(p.score)}, ${rangeName(p.score, s.from, s.to, s)}` : p.title; };
  const openNotes = (x, tab) => { if (secOf(x)) sessionStorage.setItem('abschnitt', x.sec); location.hash = `#/stueck/${x.piece}/${pieceOf(x).ue?.bild ? 'original' : secOf(x) || isSheet(pieceOf(x)) ? 'ueben' : tab}`; };

  /* ---------- Eintrag ---------- */
  /** Zuletzt in dieser Kategorie Geplantes als Vorschlag */
  const recent = (cat) => [...new Set(Object.keys(days).sort().reverse().flatMap((k) => days[k]).filter((x) => x.cat === cat && !x.piece).map((x) => x.text))].slice(0, 4);
  async function edit(x, k = day, cat = cats[0].id, notes = '', inSes = '') {
    const fresh = !x; const list = ses(k); const e = x ? { ...x } : { id: uid('pl'), cat, text: '', min: 10, ...(lastInst ? { inst: lastInst } : {}), ...(notes ? { piece: notes } : {}) }; if (list.length && !list.some((s) => s.id === e.ses)) e.ses = inSes || list[0].id; const frame = () => list.find((s) => s.id === e.ses);
    const propose = () => { const f = frame(); if (!f) return e.min; const free = (f.share[e.cat] || 0) - planned(itemsIn(list, f, items(k)).filter((y) => y.cat === e.cat)); return free > 0 ? Math.min(free, 10) : 5; }; if (fresh) e.min = propose(); const week = weekOf(k); const on = new Set([k]);
    await dialog(fresh ? 'Übung planen' : 'Übung ändern', (close) => {
      const chips = (opts, get, set) => { const c = h('div.chips'); const d = () => fill(c, opts().map(([v, l]) => h('button.tog' + (get(v) ? '.on' : ''), { 'aria-pressed': String(!!get(v)), onclick: () => { set(v); d(); } }, l))); d(); c.redraw = d; return c; };
      const what = voiceInput({ value: e.text, label: 'Was übst du?', placeholder: 'Übung oder Stück frei eintragen', oninput: (v) => { e.text = v; } });
      const hints = h('div.chips'); const drawHints = () => fill(hints, recent(e.cat).map((t) => h('button', { onclick: () => { what.input.value = e.text = t; } }, t)));
      const known = new Set(insts.map(([k]) => k)); const inst = select('', [['', 'Kein Instrument angegeben'], ...insts, ...profs.filter(([k]) => !known.has(k))], e.inst || '', (v) => { if (v) e.inst = v; else delete e.inst; }); inst.setAttribute('aria-label', 'Instrument');
      /** Steht im Stück genau ein Instrument, gilt es auch hier */
      const ownInst = () => { const l = [...new Set((pieceOf(e)?.score.parts || []).map((q) => q.inst).filter(Boolean))]; if (l.length === 1) inst.value = e.inst = l[0]; }; if (notes) ownInst();
      const secBox = h('div'); const drawSec = () => { const l = (pieceOf(e)?.sections || []).filter((s) => s.id && (!s.archiv || s.id === e.sec)); if (!l.length) { fill(secBox); return; } const q = select('', [['', 'Ganzes Stück'], ...l.map((s) => [s.id, rangeName(pieceOf(e).score, s.from, s.to, s)])], e.sec || '', (v) => { if (v) e.sec = v; else delete e.sec; }); q.setAttribute('aria-label', 'Übeabschnitt'); fill(secBox, q); };
      const sel = pieces.length ? select('', [['', 'Keine Noten hinterlegt'], ...pieces.filter((p) => !isSheet(p) || p.id === e.piece).map((p) => [p.id, p.title]), ...pieces.filter((p) => isSheet(p) && p.id !== e.piece).slice(0, 12).map((p) => [p.id, 'Übung: ' + p.title])], e.piece || '', (v) => { delete e.sec; if (v) e.piece = v; else delete e.piece; ownInst(); drawSec(); }) : null; sel?.setAttribute('aria-label', 'Noten aus dem Übetool'); drawSec();
      const min = num('Minuten', e.min, (v) => { e.min = v; mins.redraw(); }, { min: 1, max: 240 }); const mins = chips(() => [5, 10, 15, 20, 30].map((n) => [n, n]), (v) => v === e.min, (v) => { e.min = v; min.set(v); });
      const renew = () => { if (fresh && frame()) { e.min = propose(); min.set(e.min); mins.redraw(); } };
      const which = list.length > 1 ? chips(() => list.map((s, i) => [s.id, sesName(s, i)]), (v) => v === e.ses, (v) => { e.ses = v; renew(); }) : null;
      const kat = chips(() => cats.map((c) => [c.id, c.name]), (v) => v === e.cat, (v) => { e.cat = v; renew(); drawHints(); }); kat.classList.add('kat2'); drawHints();
      const done = e.done ? num('Geübte Minuten', Math.max(1, Math.round(e.done.secs / 60)), (v) => { e.done = { ...e.done, secs: v * 60 }; }, { min: 1, max: 600 }) : null;
      const ok = async (next) => {
        e.text = what.input.value.trim() || noteName(e); if (!e.text) { toast('Trage etwas ein oder hinterlege Noten.', true); what.input.focus(); return; } close(); if ((e.inst || '') !== lastInst) { lastInst = e.inst || ''; await saveSetting('planInstrument', lastInst); }
        if (fresh) for (const d of [...on].sort()) await save(d, [...items(d), { ...e, id: uid('pl') }]); else await save(k, items(k).map((y) => (y.id === e.id ? e : y))); insts = await myInsts(); draw(); if (next) edit(null, k, e.cat, '', e.ses);
      };
      return [h('div.planform', which ? h('div', h('h3', 'Übesession'), which) : null, h('div', h('h3', 'Kategorie'), kat), h('div', h('h3', 'Was?'), what, hints), h('div', h('h3', 'Instrument'), inst), sel ? h('div', h('h3', 'Noten aus dem Übetool'), sel, secBox) : null, h('div', h('h3', 'Wie lange?'), h('div.row.nw.dauer', mins, min)),
        h('div.row', list.some((s) => s.start) ? null : h('label.f', 'Uhrzeit (freiwillig)', h('input', { type: 'time', value: e.time || '', onchange: (q) => { if (q.target.value) e.time = q.target.value; else delete e.time; } })), done),
        fresh ? h('div', h('h3', 'An welchen Tagen?'), chips(() => week.map((d) => [d, weekday(d)]), (v) => on.has(v), (v) => { if (!on.delete(v)) on.add(v); if (!on.size) on.add(k); })) : null),
      h('div.act', fresh ? null : h('button.danger', { onclick: async () => { close(); if (run?.id === e.id) await setRun(null); await save(k, items(k).filter((y) => y.id !== e.id)); draw(); } }, icon('trash'), 'Löschen'), h('button', { onclick: () => close() }, 'Abbrechen'), fresh ? h('button', { title: 'Eintragen und gleich die nächste Übung', onclick: () => ok(true) }, 'Weitere') : null, h('button.pri', { onclick: () => ok(false) }, fresh ? 'Eintragen' : 'Übernehmen'))];
    }); stopDictation();
  }
  const editCats = () => dialog('Kategorien', (close) => {
    let list = cats.map((c) => ({ ...c })); const box = h('div.col');
    const d = () => fill(box, list.map((c, i) => h('div.row.nw', h(hue(c.id)), withMic(h('input.grow', { value: c.name, 'aria-label': `Kategorie ${i + 1}`, oninput: (e) => { c.name = e.target.value; } }), 'Kategorie'), h('button.ghost', { 'aria-label': 'Nach oben', disabled: !i, onclick: () => { list.splice(i - 1, 0, ...list.splice(i, 1)); d(); } }, icon('up')), h('button.ghost', { 'aria-label': `${c.name} entfernen`, disabled: list.length < 2, onclick: () => { list.splice(i, 1); d(); } }, icon('trash')))),
      h('button', { onclick: () => { list.push({ id: uid('kat'), name: '' }); d(); box.querySelectorAll('input')[list.length - 1].focus(); } }, icon('plus'), 'Kategorie hinzufügen'), h('button.ghost', { onclick: () => { list = CATS.map((c) => ({ ...c })); d(); } }, icon('undo'), 'Standard wiederherstellen')); d();
    return [h('p.small.mut', 'Gelten für Übeplan und Übetagebuch. Einträge einer entfernten Kategorie bleiben unter „Weiteres“ stehen.'), box, h('div.act', h('button', { onclick: () => close() }, 'Abbrechen'), h('button.pri', { onclick: async () => { list = list.filter((c) => c.name.trim()); if (list.length) { cats = list; await saveSetting('planKategorien', cats); } close(); draw(); } }, 'Übernehmen'))];
  });

  /* ---------- Übesession ---------- */
  const sesName = (s, i) => (s.start ? `${s.start} Uhr` : `${i + 1}. Übesession`);
  const strip = (share) => h('div.anteile', { 'aria-hidden': 'true' }, cats.filter((c) => share[c.id]).map((c) => h(hue(c.id).replace('i.kat', 'i'), { style: `flex:${share[c.id]}` })));
  const editFrame = (old = null, k = day) => {
    const have = ses(k); const last = old || (have.length ? null : frames[Object.keys(frames).sort().pop()]?.[0]); const id = old?.id || (have.length ? uid('s') : 's1'); const even = () => Object.fromEntries(cats.map((c) => [c.id, 1]));
    const prev = have[have.length - 1]; let start = last ? last.start : prev ? (prev.start ? clockAdd(prev.start, prev.min + 60) : '') : '17:00'; let total = last ? last.min : prev ? 30 : 60; let share = last && cats.some((c) => last.share[c.id]) ? Object.fromEntries(cats.map((c) => [c.id, last.share[c.id] || 0])) : spread(total, even()); const on = new Set([k]); const week = weekOf(k); const used = () => Object.values(share).reduce((a, b) => a + b, 0);
    return dialog(old ? 'Übesession ändern' : have.length ? 'Weitere Übesession' : 'Übesession festlegen', (close) => {
      const parts = h('div'); const lens = h('div.chips'); const dn = h('div.chips'); const setTotal = (v) => { total = v; share = spread(total, used() ? share : even()); min.set(v); d(); }; const min = num('Minuten', total, setTotal, { min: 5, max: 480 });
      const d = () => {
        const u = used(); let t = 0;
        fill(lens, [30, 45, 60, 90].map((n) => h('button.tog' + (n === total ? '.on' : ''), { 'aria-pressed': String(n === total), onclick: () => setTotal(n) }, n)));
        fill(parts, strip(share), cats.map((c) => { const from = t; t += share[c.id]; const step = (n) => () => { share[c.id] = Math.max(0, share[c.id] + n); d(); }; return h('div.anteil', h(hue(c.id)), h('span.grow', c.name, h('small.mut', share[c.id] && start ? `${clockAdd(start, from)} bis ${clockAdd(start, t)}` : share[c.id] ? '' : 'heute nicht')), h('button', { 'aria-label': `${c.name}: weniger`, disabled: !share[c.id], onclick: step(-Math.min(5, share[c.id])) }, '−'), h('b', share[c.id]), h('button', { 'aria-label': `${c.name}: mehr`, onclick: step(5) }, '+')); }),
          h('div.row.sp.summe', h('span' + (u === total ? '' : '.offen'), u === total ? `${total} min verteilt` : u < total ? `Noch ${total - u} min zu verteilen` : `${u - total} min zu viel`), u === total ? h('button', { onclick: () => { share = spread(total, even()); d(); } }, 'Gleichmäßig') : h('button', { onclick: () => setTotal(u) }, `Dauer auf ${u} min`)));
        fill(dn, week.map((x) => h('button.tog' + (on.has(x) ? '.on' : ''), { 'aria-pressed': String(on.has(x)), onclick: () => { if (!on.delete(x)) on.add(x); if (!on.size) on.add(k); d(); } }, weekday(x))));
      }; d();
      const ok = async () => { if (used() !== total) { toast(used() < total ? `Noch ${total - used()} min zu verteilen.` : `${used() - total} min zu viel verteilt.`, true); return; } close(); for (const x of on) await saveFrames(x, [...ses(x).filter((s) => s.id !== id), { id, start, min: total, share: { ...share } }]); draw(); };
      return [h('div.planform', h('div.row', h('label.f', 'Beginn (freiwillig)', h('input', { type: 'time', value: start, onchange: (q) => { start = q.target.value; d(); } }))), h('div', h('h3', 'Wie lange insgesamt?'), h('div.row.nw.dauer', lens, min)), h('div', h('h3', 'Zeit aufteilen'), parts), h('div', h('h3', 'An welchen Tagen?'), dn)),
        h('div.act', old ? h('button.danger', { onclick: async () => { close(); await saveFrames(k, have.filter((s) => s !== old)); draw(); } }, 'Entfernen') : null, h('button', { onclick: () => close() }, 'Abbrechen'), h('button.pri', { onclick: ok }, 'Übernehmen'))];
    });
  };

  /* ---------- Üben ---------- */
  const setRun = async (v) => { run = v; told = false; if (v) await saveSetting('planLauf', v); else await del('settings', 'planLauf'); };
  const finish = async (k, id, secs, quiet = false) => { if (run?.id === id) await setRun(null); await save(k, items(k).map((x) => (x.id === id ? { ...x, done: { at: Date.now(), secs } } : x))); draw(); if (!quiet) await celebrate(); };
  const begin = async (k, x) => { if (run) { const r = run; await finish(r.day, r.id, (Date.now() - r.at) / 1000, true); } await setRun({ day: k, id: x.id, at: Date.now() }); if (pieceOf(x)) { openNotes(x, 'ueben'); return; } draw(); };
  const undone = async (k, id) => { await save(k, items(k).map((x) => { if (x.id !== id) return x; const { done, ...y } = x; return y; })); draw(); };
  const clock = h('b.uhr'); const tick = () => { const x = run && items(run.day).find((y) => y.id === run.id); if (!x) return; const s = Math.max(0, (Date.now() - run.at) / 1000); clock.textContent = `${fmtTime(s)} von ${x.min} min`; clock.classList.toggle('um', s >= x.min * 60); if (s >= x.min * 60 && !told) { told = true; if (s < x.min * 60 + 5) { navigator.vibrate?.(300); toast(`${x.min} Minuten sind um: ${x.text}`); } } };
  const running = () => { const x = run && items(run.day).find((y) => y.id === run.id); if (!x) return null; tick(); return h('div.lauf', h('span.grow', h('b', x.text), clock), pieceOf(x) ? h('button', { onclick: () => openNotes(x, 'ueben') }, icon('book'), 'Noten') : null, h('button', { onclick: async () => { await setRun(null); draw(); } }, 'Abbrechen'), h('button.pri', { onclick: () => { const r = run; finish(r.day, r.id, (Date.now() - r.at) / 1000); } }, icon('check'), 'Fertig')); };

  /* ---------- Ansichten ---------- */
  const line = (x, from = x.time) => h('li.eintrag' + (x.done ? '.done' : ''),
    h('button.haken', { 'aria-label': x.done ? `${x.text}: doch nicht geübt` : `${x.text}: geübt`, 'aria-pressed': String(!!x.done), onclick: () => (x.done ? undone(day, x.id) : finish(day, x.id, x.min * 60)) }, x.done ? icon('check') : null),
    h('button.main', { onclick: () => edit(x) }, h('b', x.text), h('span.small.mut', [from && `${from} Uhr`, x.done ? `${Math.max(1, Math.round(x.done.secs / 60))} von ${x.min} min geübt` : `${x.min} min`, insts.length > 1 && instName(x.inst)].filter(Boolean).join(' · ')), pieceOf(x) && noteName(x) !== x.text ? h('span.small.hinterlegt', noteName(x)) : null),
    pieceOf(x) ? h('button.ghost.notenauf', { 'aria-label': `${x.text}: Noten öffnen`, title: 'Noten öffnen', onclick: () => openNotes(x, 'noten') }, icon('book')) : null,
    x.done || run?.id === x.id ? null : h('button.los', { 'aria-label': `${x.text} starten`, onclick: () => begin(day, x) }, icon('play'), 'Start'));
  const stepper = (label, sub, step, home) => h('div.blaettern', h('button.ghost', { 'aria-label': 'Zurück', onclick: () => goDay(addDays(day, -step)) }, icon('back')), h('div', h('b', label), h('span.small.mut', sub)), h('button.ghost.vor', { 'aria-label': 'Weiter', onclick: () => goDay(addDays(day, step)) }, icon('back')), home ? null : h('button', { onclick: () => goDay(dayKey()) }, 'Heute'));
  const sum = (l) => (l.length ? `${planned(l)} min geplant${practised(l) ? `, ${practised(l)} min geübt` : ''}` : 'Noch nichts geplant');
  const dayView = () => {
    const l = items(); const name = dayDate(day).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    const list = ses(); const many = list.length > 1;
    const note = (g) => (!list.length ? null : h('small' + (g.rest < 0 ? '.offen' : ''), [g.min ? (g.from ? `${g.from} bis ${g.to} · ` : '') + `${g.min} min` : '', !g.min && !g.items.length ? 'heute nicht' : g.rest < 0 ? `${-g.rest} min zu viel` : g.rest && g.items.length ? `${g.rest} min frei` : ''].filter(Boolean).join(' · ')));
    const boxes = (groups, id) => h('div.kats', groups.map((g) => h('section.katbox', h('h2', h(hue(g.cat.id)), h('span.grow', g.cat.name, note(g)), g.cat.id ? h('button.ghost.add', { 'aria-label': `${g.cat.name}: Übung planen`, onclick: () => edit(null, day, g.cat.id, '', id) }, icon('plus')) : null), g.items.length ? h('ul', g.items.map((x) => line(x.item, x.from || x.item.time))) : null)));
    return [stepper(day === dayKey() ? 'Heute, ' + name : name, sum(l), 1, day === dayKey()), running(),
      list.length ? list.map((s, i) => [h('button.session', { onclick: () => editFrame(s), 'aria-label': many ? `${sesName(s, i)}: Übesession ändern` : 'Übesession ändern' }, h('span.row.sp.nw', h('b', (many && !s.start ? `${i + 1}. ` : '') + 'Übesession' + (s.start ? ` ${s.start} bis ${clockAdd(s.start, s.min)} Uhr` : '')), h('span', `${s.min} min`, icon('pen'))), strip(s.share)), boxes(timeline(s, itemsIn(list, s, l), cats).filter((g) => !many || g.min || g.items.length), s.id)])
        : [h('div.row.unten.oben', h('button.pri', { onclick: () => editFrame() }, icon('plus'), 'Übesession festlegen')), boxes(byCategory(l, cats).map((g) => ({ ...g, items: g.items.map((item) => ({ item })) })), '')],
      h('div.row.unten', list.length ? h('button', { onclick: () => editFrame() }, icon('plus'), 'Weitere Übesession') : null, h('button.ghost', { onclick: editCats }, icon('pen'), 'Kategorien ändern'))];
  };
  const brief = (x, k) => h('button.ghost.kurz' + (x.done ? '.done' : ''), { onclick: () => edit(x, k) }, h(hue(x.cat)), h('span.grow', x.time ? x.time + ' ' : '', x.text), h('span.small.mut', x.done ? icon('check') : `${x.min}`));
  const weekView = () => {
    const w = weekOf(day); const l = w.flatMap((k) => items(k)); const before = w.map((k) => items(addDays(k, -7))); const framed = w.map((k) => ses(addDays(k, -7)));
    const take = async () => { let n = 0; let m = 0; for (const [i, k] of w.entries()) { const more = framed[i].filter((s) => !ses(k).some((q) => q.id === s.id || (q.start && q.start === s.start))); if (more.length) { m++; await saveFrames(k, [...ses(k), ...structuredClone(more)]); } const add = copyItems(before[i], items(k), uid); n += add.length; if (add.length) await save(k, [...items(k), ...add]); } draw(); toast(n || m ? 'Plan der Vorwoche übernommen.' : 'Aus der Vorwoche steht schon alles da.'); };
    return [stepper(`${short(w[0])} bis ${short(w[6])}`, sum(l), 7, w.includes(dayKey())), running(),
      h('div.woche', w.map((k) => h('section' + (k === dayKey() ? '.heute' : ''), h('div.kopf', h('button.ghost.tagname', { 'aria-label': `${weekday(k)} ${short(k)} öffnen`, onclick: () => { goDay(k); location.hash = '#/plan/tag'; } }, h('b', weekday(k)), ' ', short(k), h('span.small.mut', ses(k).length ? `${ses(k).reduce((q, s) => q + s.min, 0)} min` : items(k).length ? `${planned(items(k))} min` : '')), h('button.ghost.add', { 'aria-label': `${weekday(k)}: Übung planen`, onclick: () => edit(null, k) }, icon('plus'))), ses(k).length ? ses(k).map((s) => [strip(s.share), s.start ? h('span.small.mut', `${s.start} bis ${clockAdd(s.start, s.min)} Uhr`) : null, byCategory(itemsIn(ses(k), s, items(k)), cats).flatMap((g) => g.items).map((x) => brief(x, k))]) : inOrder(items(k)).map((x) => brief(x, k))))),
      before.some((b) => b.length) || framed.some((f) => f.length) ? h('div.row.unten', h('button', { onclick: take }, icon('copy'), 'Vorwoche übernehmen')) : null];
  };
  /** Metronomzeit eines Tages: Kategorie zuordnen oder löschen */
  const metroEntry = (k, e) => dialog('Metronom', (c) => [h('p', `Am ${dayDate(k).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })} lief das Metronom ${Math.max(1, Math.round(e.secs / 60))} Minuten.`), select('Kategorie', cats.map((x) => [x.id, x.name]), e.cat, async (v) => { metro[k].cat = v; await saveSetting(ZEIT + k, metro[k]); draw(); }),
    h('div.act', h('button.danger', { onclick: async () => { c(); if (!await confirmBox('Metronomzeit löschen?', 'Nur die Metronomzeit dieses Tages wird gelöscht.', 'Löschen', true)) return; delete metro[k]; await del('settings', ZEIT + k); draw(); } }, icon('trash'), 'Löschen'), h('button.pri', { onclick: () => c() }, 'Fertig'))]);
  const diaryView = () => {
    const list = diary(days, sessions, cats.find((c) => c.id === 'solo')?.id || '', metro); const known = new Set(cats.map((c) => c.id)); const has = (e) => !only || e.cat === only; const shown = list.map((d) => ({ ...d, entries: d.entries.filter(has) })).filter((d) => d.entries.length);
    const row = (e, d) => h('li.eintrag', h(hue(e.cat)), h('button.main', { onclick: () => (e.session ? showResult(e.session) : e.item ? edit(e.item, d.day) : metroEntry(d.day, e)) }, h('b', e.text), h('span.small.mut', [cats.find((c) => c.id === e.cat)?.name || (known.has(e.cat) ? '' : 'Weiteres'), `${Math.max(1, Math.round(e.secs / 60))} min`, e.session && `${e.session.ok} richtig, ${e.session.bad + e.session.extra} falsch`, e.kind === 'metro' && e.secs - e.extra >= 60 && `davon ${Math.round(e.extra / 60)} min zusätzlich zu den Übungen`].filter(Boolean).join(' · '))),
      e.session ? h('button.ghost', { 'aria-label': 'Eintrag löschen', onclick: async () => { if (await confirmBox('Eintrag löschen?', 'Nur dieser Tagebucheintrag wird gelöscht.', 'Löschen', true)) { await del('sessions', e.session.id); sessions.splice(sessions.indexOf(e.session), 1); draw(); } } }, icon('trash')) : null);
    return [h('div.chips.filter', [['', 'Alle'], ...cats.map((c) => [c.id, c.name])].map(([v, l]) => h('button.tog' + (only === v ? '.on' : ''), { 'aria-pressed': String(only === v), onclick: () => { only = v; draw(); } }, l))),
      shown.length ? shown.map((d) => h('section.katbox', h('h2', h('span.grow', dayDate(d.day).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })), only ? null : h('span.small.mut', `${Math.max(1, Math.round(d.secs / 60))} min`)), h('ul', d.entries.map((e) => row(e, d))))) : h('p.empty', only ? 'In dieser Kategorie steht noch nichts.' : 'Noch nichts geübt. Was du im Übeplan abhakst, jeder bewertete Durchlauf und die Zeit mit dem Metronom erscheinen hier.'), h('div.row.unten', h('button.ghost', { onclick: editCats }, icon('pen'), 'Kategorien ändern'))];
  };
  const prize = await rewardState(); let goals = [];
  const redraw = async () => { goals = await goalsView(redraw); draw(); };
  const draw = () => fill(body, h('div.ttabs', [['tag', 'Tag'], ['woche', 'Woche'], ['tagebuch', 'Übetagebuch'], prize?.on === false && tab !== 'ziele' ? null : ['ziele', 'Ziele']].filter(Boolean).map(([k, l]) => h('button' + (tab === k ? '.on' : ''), { 'aria-pressed': String(tab === k), onclick: () => { location.hash = '#/plan/' + k; } }, l))), { tag: dayView, woche: weekView, tagebuch: diaryView, ziele: () => goals }[tab]());
  root.append(h('div.page.plan', title, body)); if (tab === 'ziele') await redraw(); else draw(); const t = setInterval(tick, 1000);
  const from = sessionStorage.getItem('planNoten'); sessionStorage.removeItem('planNoten'); if (from && pieces.some((p) => p.id === from)) edit(null, day, (cats.find((c) => c.id === 'solo') || cats[0]).id, from);
  return () => { clearInterval(t); stopDictation(); };
}
