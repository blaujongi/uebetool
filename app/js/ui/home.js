// Startseite: Kacheln zu allen Werkzeugen und Optionen
import { h, fill, icon, head, tile } from './dom.js'; import { openMenu } from './menu.js'; import { volumeDialog } from './volume.js'; import { all, setting } from '../store.js'; import { draftCount, draftInterrupted } from '../draft.js'; import { onOffline } from '../offline.js'; import { onInstall, install, asApp } from '../install.js'; import { saveSetting } from '../store.js';
let resumed = false;
export async function mount(root) {
  const go = (hash, key, val) => () => { if (key) sessionStorage.setItem(key, val); location.hash = hash; };
  // Android hat die App beim Fotografieren oder Erkennen geschlossen: Die Stückeseite macht dort weiter
  if (!resumed) { resumed = true; const r = await draftInterrupted(); if (r.run || r.cam) { sessionStorage.setItem('oeffne', r.run ? 'weiter' : 'kamera'); location.replace('#/stuecke'); return null; } }
  const [pieces, waiting, prize] = await Promise.all([all('pieces'), draftCount(), setting('belohnung', null)]); pieces.sort((a, b) => b.updated - a.updated);
  const t = (label, ic, act, cls) => { const e = tile(label, icon(ic), false, act); e.removeAttribute('aria-pressed'); if (cls) e.classList.add(cls); return e; };
  const block = (title, ic, area, ...tiles) => h('section.hblock.a-' + area, h('h2', icon(ic), title), h('div.tiles', tiles)); const net = h('p.small.mut.net', { 'aria-live': 'polite' });
  const un = onOffline((s) => fill(net, { bereit: '✓ Funktioniert auch ohne Internet', laden: 'Wird für die Nutzung ohne Internet geladen …' }[s.app] || null)); const last = pieces[0]; const cont = last ? h('a.cont', { href: `#/stueck/${last.id}/ueben` }, icon('play'), h('span', h('small', 'Weiterüben'), h('b', last.title))) : null;
  // Nur als App steht das Übetool im Menü „Teilen“. „Später“ blendet den Hinweis 30 Tage aus.
  const tip = h('div'); const quiet = Date.now() - (await setting('installSpaeter', 0)) < 30 * 864e5; const later = async () => { fill(tip); un2(); await saveSetting('installSpaeter', Date.now()); };
  const un2 = onInstall((s) => fill(tip, s.app || quiet || !(s.can || (s.android && !s.known)) ? null : h('div.note.ok.row.sp', h('span', s.android ? 'Als App installiert erscheint das Übetool im Menü „Teilen“: Screenshots und Noten direkt hineinschicken.' : 'Das Übetool lässt sich als App installieren.'), h('span.row', s.can ? h('button', { onclick: install }, 'Installieren') : h('button', { onclick: go('#/mehr', 'mehrAuf', 'Installation') }, 'So geht es'), h('button.ghost', { onclick: later }, 'Später')))));
  root.append(h('div.page.home', head('Übetool', 'home'), tip, waiting ? h('div.note.ok.row.sp', h('span', waiting === 1 ? 'Eine aufgenommene Seite wartet noch.' : `${waiting} aufgenommene Seiten warten noch.`), h('button.pri', { onclick: go('#/stuecke', 'oeffne', 'foto') }, 'Weitermachen')) : null, cont, h('div.hgrid',
    block('Noten', 'book', 'stuecke', t('Foto oder PDF', 'cam', go('#/stuecke', 'oeffne', 'foto'), 'go'), t('Stücke', 'book', go('#/stuecke')), t('Datei', 'file', go('#/stuecke', 'oeffne', 'datei')), t('Weiteres', 'plus', go('#/stuecke', 'oeffne', 'wege'))),
    block('Werkzeuge', 'horn', 'stimmen', t('Stimmgerät', 'fork', go('#/stimmen', 'stimmTab', 'ein')), t('Metronom', 'metro', go('#/metronom')), t('Instrumente', 'horn', go('#/instrumente')), t('Übeplan', 'check', go('#/plan/tag')), t('Übetagebuch', 'list', go('#/plan/tagebuch')), prize?.on === false ? null : t('Ziele', 'star', go('#/plan/ziele'))),
    block('Optionen', 'tune', 'mehr', t('Lautstärke', 'sound', volumeDialog), t('Sicherung', 'share', go('#/mehr', 'mehrAuf', 'Sicherung')), t('Offline-Nutzung', 'cloud', go('#/mehr', 'mehrAuf', 'Offline-Nutzung')), t('Update', 'redo', openMenu), asApp() ? null : t('Installation', 'inst', go('#/mehr', 'mehrAuf', 'Installation')), t('Einstellungen', 'more', go('#/mehr')))), net));
  return () => { un(); un2(); };
}
