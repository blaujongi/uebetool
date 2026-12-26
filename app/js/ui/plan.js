// Übeplan (Tag, Woche) und Übetagebuch mit denselben Kategorien
import { h, fill, icon, head, toast, dialog, confirmBox, fmtTime, num, select } from './dom.js'; import { voiceInput, stopDictation } from './voice.js'; import { showResult } from './result.js';
import { all, del, setting, saveSetting } from '../store.js'; import { uid } from '../core/model.js';
import { CATS, dayKey, dayDate, addDays, weekOf, planned, practised, inOrder, byCategory, copyItems, diary } from '../core/plan.js';

const KEY = 'plan:'; const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const short = (k) => dayDate(k).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }); const weekday = (k) => DAYS[(dayDate(k).getDay() + 6) % 7];
const TITLE = { tag: 'Übeplan', woche: 'Übeplan', tagebuch: 'Übetagebuch' };

export async function mount(root, tab = 'tag') {
  const days = {}; for (const s of await all('settings')) if (s.id.startsWith(KEY)) days[s.id.slice(KEY.length)] = s.v;
  let cats = await setting('planKategorien', CATS); let run = await setting('planLauf', null); let told = false; let day = sessionStorage.getItem('planTag') || dayKey(); let only = '';
  const pieces = (await all('pieces')).sort((a, b) => b.updated - a.updated); const sessions = await all('sessions');
  const body = h('div'); const title = head(TITLE[tab], 'list'); const items = (k = day) => days[k] || []; const hue = (id) => 'i.kat.k' + (cats.findIndex((c) => c.id === id) + 1);
  const save = async (k, list) => { days[k] = list; if (list.length) await saveSetting(KEY + k, list); else { delete days[k]; await del('settings', KEY + k); } };
  const goDay = (k) => { day = k; sessionStorage.setItem('planTag', k); draw(); };

  /* ---------- Eintrag ---------- */
  /** Zuletzt in dieser Kategorie Geplantes als Vorschlag */
  const recent = (cat) => [...new Set(Object.keys(days).sort().reverse().flatMap((k) => days[k]).filter((x) => x.cat === cat && !x.piece).map((x) => x.text))].slice(0, 4);
  async function edit(x, k = day, cat = cats[0].id) {
    const fresh = !x; const e = x ? { ...x } : { id: uid('pl'), cat, text: '', min: 10 }; const week = weekOf(k); const on = new Set([k]);
    await dialog(fresh ? 'Übung planen' : 'Übung ändern', (close) => {
      const chips = (opts, get, set) => { const c = h('div.chips'); const d = () => fill(c, opts().map(([v, l]) => h('button.tog' + (get(v) ? '.on' : ''), { 'aria-pressed': String(!!get(v)), onclick: () => { set(v); d(); } }, l))); d(); c.redraw = d; return c; };
      const what = voiceInput({ value: e.text, label: 'Was übst du?', placeholder: 'Zum Beispiel Etüde Nr. 5', oninput: (v) => { e.text = v; delete e.piece; if (sel) sel.value = ''; } });
      const hints = h('div.chips'); const drawHints = () => fill(hints, recent(e.cat).map((t) => h('button', { onclick: () => { what.input.value = e.text = t; delete e.piece; } }, t)));
      const sel = pieces.length ? select('', [['', 'Aus meinen Stücken …'], ...pieces.map((p) => [p.id, p.title])], e.piece || '', (v) => { if (v) { e.piece = v; what.input.value = e.text = pieces.find((p) => p.id === v).title; } else delete e.piece; }) : null; sel?.setAttribute('aria-label', 'Aus meinen Stücken');
      const min = num('Minuten', e.min, (v) => { e.min = v; mins.redraw(); }, { min: 1, max: 240 }); const mins = chips(() => [5, 10, 15, 20, 30].map((n) => [n, n]), (v) => v === e.min, (v) => { e.min = v; min.set(v); });
      const kat = chips(() => cats.map((c) => [c.id, c.name]), (v) => v === e.cat, (v) => { e.cat = v; drawHints(); }); drawHints();
      const done = e.done ? num('Geübte Minuten', Math.max(1, Math.round(e.done.secs / 60)), (v) => { e.done = { ...e.done, secs: v * 60 }; }, { min: 1, max: 600 }) : null;
      const ok = async () => {
        e.text = what.input.value.trim(); if (!e.text) { toast('Trage ein, was du üben willst.', true); what.input.focus(); return; } close();
        if (fresh) for (const d of [...on].sort()) await save(d, [...items(d), { ...e, id: uid('pl') }]); else await save(k, items(k).map((y) => (y.id === e.id ? e : y))); draw();
      };
      return [h('div.planform', h('div', h('h3', 'Kategorie'), kat), h('div', h('h3', 'Was?'), what, sel, hints), h('div', h('h3', 'Wie lange?'), h('div.row.nw.dauer', mins, min)),
        h('div.row', h('label.f', 'Uhrzeit (freiwillig)', h('input', { type: 'time', value: e.time || '', onchange: (q) => { if (q.target.value) e.time = q.target.value; else delete e.time; } })), done),
        fresh ? h('div', h('h3', 'An welchen Tagen?'), chips(() => week.map((d) => [d, weekday(d)]), (v) => on.has(v), (v) => { if (!on.delete(v)) on.add(v); if (!on.size) on.add(k); })) : null),
      h('div.act', fresh ? null : h('button.danger', { onclick: async () => { close(); if (run?.id === e.id) await setRun(null); await save(k, items(k).filter((y) => y.id !== e.id)); draw(); } }, icon('trash'), 'Löschen'), h('button', { onclick: () => close() }, 'Abbrechen'), h('button.pri', { onclick: ok }, fresh ? 'Eintragen' : 'Übernehmen'))];
    }); stopDictation();
  }
  const editCats = () => dialog('Kategorien', (close) => {
    let list = cats.map((c) => ({ ...c })); const box = h('div.col');
    const d = () => fill(box, list.map((c, i) => h('div.row.nw', h(hue(c.id)), h('input.grow', { value: c.name, 'aria-label': `Kategorie ${i + 1}`, oninput: (e) => { c.name = e.target.value; } }), h('button.ghost', { 'aria-label': 'Nach oben', disabled: !i, onclick: () => { list.splice(i - 1, 0, ...list.splice(i, 1)); d(); } }, icon('up')), h('button.ghost', { 'aria-label': `${c.name} entfernen`, disabled: list.length < 2, onclick: () => { list.splice(i, 1); d(); } }, icon('trash')))),
      h('button', { onclick: () => { list.push({ id: uid('kat'), name: '', sub: '' }); d(); box.querySelectorAll('input')[list.length - 1].focus(); } }, icon('plus'), 'Kategorie hinzufügen')); d();
    return [h('p.small.mut', 'Gelten für Übeplan und Übetagebuch. Einträge einer entfernten Kategorie bleiben unter „Weiteres“ stehen.'), box, h('div.act', h('button', { onclick: () => close() }, 'Abbrechen'), h('button.pri', { onclick: async () => { list = list.filter((c) => c.name.trim()); if (list.length) { cats = list; await saveSetting('planKategorien', cats); } close(); draw(); } }, 'Übernehmen'))];
  });

  /* ---------- Üben ---------- */
  const setRun = async (v) => { run = v; told = false; if (v) await saveSetting('planLauf', v); else await del('settings', 'planLauf'); };
  const finish = async (k, id, secs) => { if (run?.id === id) await setRun(null); await save(k, items(k).map((x) => (x.id === id ? { ...x, done: { at: Date.now(), secs } } : x))); draw(); };
  const begin = async (k, x) => { if (run) { const r = run; await finish(r.day, r.id, (Date.now() - r.at) / 1000); } await setRun({ day: k, id: x.id, at: Date.now() }); if (x.piece && pieces.some((p) => p.id === x.piece)) { location.hash = `#/stueck/${x.piece}/ueben`; return; } draw(); };
  const undone = async (k, id) => { await save(k, items(k).map((x) => { if (x.id !== id) return x; const { done, ...y } = x; return y; })); draw(); };
  const clock = h('b.uhr'); const tick = () => { const x = run && items(run.day).find((y) => y.id === run.id); if (!x) return; const s = Math.max(0, (Date.now() - run.at) / 1000); clock.textContent = `${fmtTime(s)} von ${x.min} min`; clock.classList.toggle('um', s >= x.min * 60); if (s >= x.min * 60 && !told) { told = true; if (s < x.min * 60 + 5) { navigator.vibrate?.(300); toast(`${x.min} Minuten sind um: ${x.text}`); } } };
  const running = () => { const x = run && items(run.day).find((y) => y.id === run.id); if (!x) return null; tick(); return h('div.lauf', h('span.grow', h('b', x.text), clock), x.piece ? h('a.btn', { href: `#/stueck/${x.piece}/ueben` }, 'Noten') : null, h('button', { onclick: async () => { await setRun(null); draw(); } }, 'Abbrechen'), h('button.pri', { onclick: () => { const r = run; finish(r.day, r.id, (Date.now() - r.at) / 1000); } }, icon('check'), 'Fertig')); };

  /* ---------- Ansichten ---------- */
  const line = (x) => h('li.eintrag' + (x.done ? '.done' : ''),
    h('button.haken', { 'aria-label': x.done ? `${x.text}: doch nicht geübt` : `${x.text}: geübt`, 'aria-pressed': String(!!x.done), onclick: () => (x.done ? undone(day, x.id) : finish(day, x.id, x.min * 60)) }, x.done ? icon('check') : null),
    h('button.main', { onclick: () => edit(x) }, h('b', x.text), h('span.small.mut', [x.time && `${x.time} Uhr`, x.done ? `${Math.max(1, Math.round(x.done.secs / 60))} von ${x.min} min geübt` : `${x.min} min`].filter(Boolean).join(' · '))),
    x.done || run?.id === x.id ? null : h('button.los', { 'aria-label': `${x.text} starten`, onclick: () => begin(day, x) }, icon('play'), 'Start'));
  const stepper = (label, sub, step, home) => h('div.blaettern', h('button.ghost', { 'aria-label': 'Zurück', onclick: () => goDay(addDays(day, -step)) }, icon('back')), h('div', h('b', label), h('span.small.mut', sub)), h('button.ghost.vor', { 'aria-label': 'Weiter', onclick: () => goDay(addDays(day, step)) }, icon('back')), home ? null : h('button', { onclick: () => goDay(dayKey()) }, 'Heute'));
  const sum = (l) => (l.length ? `${planned(l)} min geplant${practised(l) ? `, ${practised(l)} min geübt` : ''}` : 'Noch nichts geplant');
  const dayView = () => {
    const l = items(); const name = dayDate(day).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    return [stepper(day === dayKey() ? 'Heute, ' + name : name, sum(l), 1, day === dayKey()), running(),
      h('div.kats', byCategory(l, cats).map(({ cat, items: g }) => h('section.katbox', h('h2', h(hue(cat.id)), h('span.grow', cat.name, cat.sub ? h('small', cat.sub) : null), cat.id ? h('button.ghost.add', { 'aria-label': `${cat.name}: Übung planen`, onclick: () => edit(null, day, cat.id) }, icon('plus')) : null), g.length ? h('ul', g.map(line)) : null))),
      h('div.row.unten', h('button.ghost', { onclick: editCats }, icon('pen'), 'Kategorien ändern'))];
  };
  const weekView = () => {
    const w = weekOf(day); const l = w.flatMap((k) => items(k)); const before = w.map((k) => items(addDays(k, -7)));
    const take = async () => { let n = 0; for (const [i, k] of w.entries()) { const add = copyItems(before[i], items(k), uid); n += add.length; if (add.length) await save(k, [...items(k), ...add]); } draw(); toast(n ? `${n} ${n === 1 ? 'Übung' : 'Übungen'} aus der Vorwoche eingetragen.` : 'Aus der Vorwoche steht schon alles da.'); };
    return [stepper(`${short(w[0])} bis ${short(w[6])}`, sum(l), 7, w.includes(dayKey())), running(),
      h('div.woche', w.map((k) => h('section' + (k === dayKey() ? '.heute' : ''), h('div.kopf', h('button.ghost.tagname', { 'aria-label': `${weekday(k)} ${short(k)} öffnen`, onclick: () => { goDay(k); location.hash = '#/plan/tag'; } }, h('b', weekday(k)), ' ', short(k), h('span.small.mut', items(k).length ? `${planned(items(k))} min` : '')), h('button.ghost.add', { 'aria-label': `${weekday(k)}: Übung planen`, onclick: () => edit(null, k) }, icon('plus'))),
        inOrder(items(k)).map((x) => h('button.ghost.kurz' + (x.done ? '.done' : ''), { onclick: () => edit(x, k) }, h(hue(x.cat)), h('span.grow', x.time ? x.time + ' ' : '', x.text), h('span.small.mut', x.done ? icon('check') : `${x.min}`)))))),
      before.some((b) => b.length) ? h('div.row.unten', h('button', { onclick: take }, icon('copy'), 'Vorwoche übernehmen')) : null];
  };
  const diaryView = () => {
    const list = diary(days, sessions, cats.find((c) => c.id === 'stueck')?.id || ''); const known = new Set(cats.map((c) => c.id)); const has = (e) => !only || e.cat === only; const shown = list.map((d) => ({ ...d, entries: d.entries.filter(has) })).filter((d) => d.entries.length);
    const row = (e, d) => h('li.eintrag', h(hue(e.cat)), h('button.main', { onclick: () => (e.session ? showResult(e.session) : edit(e.item, d.day)) }, h('b', e.text), h('span.small.mut', [cats.find((c) => c.id === e.cat)?.name || (known.has(e.cat) ? '' : 'Weiteres'), `${Math.max(1, Math.round(e.secs / 60))} min`, e.session && `${e.session.ok} richtig, ${e.session.bad + e.session.extra} falsch`].filter(Boolean).join(' · '))),
      e.session ? h('button.ghost', { 'aria-label': 'Eintrag löschen', onclick: async () => { if (await confirmBox('Eintrag löschen?', 'Nur dieser Tagebucheintrag wird gelöscht.', 'Löschen', true)) { await del('sessions', e.session.id); sessions.splice(sessions.indexOf(e.session), 1); draw(); } } }, icon('trash')) : null);
    return [h('div.chips.filter', [['', 'Alle'], ...cats.map((c) => [c.id, c.name])].map(([v, l]) => h('button.tog' + (only === v ? '.on' : ''), { 'aria-pressed': String(only === v), onclick: () => { only = v; draw(); } }, l))),
      shown.length ? shown.map((d) => h('section.katbox', h('h2', h('span.grow', dayDate(d.day).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })), only ? null : h('span.small.mut', `${Math.max(1, Math.round(d.secs / 60))} min`)), h('ul', d.entries.map((e) => row(e, d))))) : h('p.empty', only ? 'In dieser Kategorie steht noch nichts.' : 'Noch nichts geübt. Was du im Übeplan abhakst und jeder bewertete Durchlauf erscheint hier.')];
  };
  const draw = () => fill(body, h('div.ttabs', [['tag', 'Tag'], ['woche', 'Woche'], ['tagebuch', 'Übetagebuch']].map(([k, l]) => h('button' + (tab === k ? '.on' : ''), { 'aria-pressed': String(tab === k), onclick: () => { location.hash = '#/plan/' + k; } }, l))), { tag: dayView, woche: weekView, tagebuch: diaryView }[tab]());
  root.append(h('div.page.plan', title, body)); draw(); const t = setInterval(tick, 1000);
  return () => { clearInterval(t); stopDictation(); };
}
