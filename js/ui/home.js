// Startseite: im einfachen Modus sechs große Felder, im Expertenmodus Kacheln zu allen Werkzeugen und Optionen
import { h, fill, icon, head, isExpert } from './dom.js'; import { all, setting } from '../store.js'; import { draftCount, draftInterrupted } from '../draft.js'; import { isSheet } from '../data.js'; import { onOffline } from '../offline.js'; import { onInstall, install } from '../install.js'; import { saveSetting } from '../store.js'; import { expertBlocks, goTo as go } from './kacheln.js'; import { syncNote } from './erinnern.js'; import { openTasks } from './heute.js'; import { myInst, askInst, firstQuestion, shortName } from './instwahl.js';
let resumed = false;
export async function mount(root) {
  // Android hat die App beim Fotografieren oder Erkennen geschlossen: Die Stückeseite macht dort weiter
  if (!resumed) { resumed = true; const r = await draftInterrupted(); if (r.run || r.cam) { sessionStorage.setItem('oeffne', r.run ? 'weiter' : 'kamera'); location.replace('#/stuecke'); return null; } }
  const page = h('div.page.home'); root.append(page); let off = () => {};
  const draw = async () => {
    off(); off = () => {}; const [pieces, waiting, prize] = await Promise.all([all('pieces'), draftCount(), setting('belohnung', null)]); const last = pieces.filter((p) => !isSheet(p) && !p.archiv).sort((a, b) => b.updated - a.updated)[0];
    const cont = last ? h('a.cont', { href: `#/stueck/${last.id}/ueben` }, icon('play'), h('span', h('small', 'Weiterüben'), h('b', last.title))) : null; const wait = waiting ? h('div.note.ok.row.sp', h('span', waiting === 1 ? 'Eine aufgenommene Seite wartet noch.' : `${waiting} aufgenommene Seiten warten noch.`), h('button.pri', { onclick: go('#/stuecke', 'oeffne', 'foto') }, 'Weitermachen')) : null; const sync = await syncNote(draw);
    if (!isExpert()) {
      const inst = await myInst(); const n = await openTasks(); const big = (label, sub, ic, cls, hash, ...k) => h('button.feld.' + cls, { onclick: go(hash, ...k) }, icon(ic), h('span', h('b', label), sub ? h('small', sub) : null));
      return fill(page, head('Übetool', 'home'), wait, inst ? sync : null, inst ? null : await firstQuestion(draw), h('div.felder', big('Heute üben', n ? (n === 1 ? '1 Aufgabe' : `${n} Aufgaben`) : 'Vorschläge und Sterne', 'star', 'a-heute', '#/heute'), big('Meine Stücke', 'Noten holen und üben', 'book', 'a-stuecke', '#/stuecke'), big('Stimmen', 'Ist mein Ton richtig?', 'fork', 'a-stimmen', '#/stimmen', 'stimmTab', 'ein'), big('Metronom', 'Der Klick zum Mitspielen', 'metro', 'a-metronom', '#/metronom'), big('Einspielen', 'Übungen zum Warmwerden', 'scale', 'a-einspielen', '#/uebungen', 'uebReiter', 'einspielen'), big('Aufnehmen', 'Dich selbst anhören', 'mic', 'a-aufnehmen', '#/aufnahmen')), cont,
        h('div.row.sp.fuss', inst ? h('button.ghost', { 'aria-label': `Mein Instrument: ${inst.name}, ändern`, onclick: async () => { if (await askInst()) draw(); } }, icon('horn'), shortName(inst.name)) : h('span'), h('a.btn.ghost', { href: '#/mehr' }, icon('more'), 'Mehr')));
    }
    const net = h('p.small.mut.net', { 'aria-live': 'polite' }); const un = onOffline((s) => fill(net, { bereit: '✓ Funktioniert auch ohne Internet', laden: 'Wird für die Nutzung ohne Internet geladen …' }[s.app] || null));
    // Nur als App steht das Übetool im Menü „Teilen“. „Später“ blendet den Hinweis 30 Tage aus.
    const tip = h('div'); const quiet = Date.now() - (await setting('installSpaeter', 0)) < 30 * 864e5; let un2 = () => {}; const later = async () => { fill(tip); un2(); await saveSetting('installSpaeter', Date.now()); };
    un2 = onInstall((s) => fill(tip, s.app || quiet || !(s.can || (s.android && !s.known)) ? null : h('div.note.ok.row.sp', h('span', s.android ? 'Als App installiert erscheint das Übetool im Menü „Teilen“: Screenshots und Noten direkt hineinschicken.' : 'Das Übetool lässt sich als App installieren.'), h('span.row', s.can ? h('button', { onclick: install }, 'Installieren') : h('button', { onclick: go('#/mehr', 'mehrAuf', 'Installation') }, 'So geht es'), h('button.ghost', { onclick: later }, 'Später')))));
    off = () => { un(); un2(); }; fill(page, head('Übetool', 'home'), tip, wait, sync, h('div.hgrid', expertBlocks(prize)), cont, net);
  };
  await draw(); addEventListener('modus', draw); return () => { removeEventListener('modus', draw); off(); };
}
