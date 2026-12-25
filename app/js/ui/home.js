// Startseite: Kacheln zu allen Werkzeugen und Optionen
import { h, fill, icon, head, tile } from './dom.js'; import { openMenu } from './menu.js'; import { volumeDialog } from './volume.js'; import { all } from '../store.js'; import { draftCount, draftInterrupted } from '../draft.js'; import { onOffline } from '../offline.js';
let resumed = false;
export async function mount(root) {
  const go = (hash, key, val) => () => { if (key) sessionStorage.setItem(key, val); location.hash = hash; };
  // Android hat die App beim Fotografieren oder Erkennen geschlossen: Die Stückeseite macht dort weiter
  if (!resumed) { resumed = true; const r = await draftInterrupted(); if (r.run || r.cam) { sessionStorage.setItem('oeffne', r.run ? 'weiter' : 'kamera'); location.replace('#/stuecke'); return null; } }
  const [pieces, waiting] = await Promise.all([all('pieces'), draftCount()]); pieces.sort((a, b) => b.updated - a.updated);
  const t = (label, ic, act, cls) => { const e = tile(label, icon(ic), false, act); e.removeAttribute('aria-pressed'); if (cls) e.classList.add(cls); return e; };
  const block = (title, area, ...tiles) => h('section.hblock.a-' + area, h('h2', title), h('div.tiles', tiles)); const net = h('p.small.mut.net', { 'aria-live': 'polite' });
  const un = onOffline((s) => fill(net, { bereit: '✓ Funktioniert auch ohne Internet', laden: 'Wird für die Nutzung ohne Internet geladen …' }[s.app] || null)); const last = pieces[0]; const cont = last ? h('a.cont', { href: `#/stueck/${last.id}/ueben` }, icon('play'), h('span', h('small', 'Weiterüben'), h('b', last.title))) : null;
  root.append(h('div.page.home', head('Übetool', 'home'), waiting ? h('div.note.ok.row.sp', h('span', waiting === 1 ? 'Eine aufgenommene Seite wartet noch.' : `${waiting} aufgenommene Seiten warten noch.`), h('button.pri', { onclick: go('#/stuecke', 'oeffne', 'foto') }, 'Weitermachen')) : null, cont, h('div.hgrid',
    block('Noten', 'stuecke', t('Foto oder PDF', 'cam', go('#/stuecke', 'oeffne', 'foto'), 'go'), t('Meine Stücke', 'book', go('#/stuecke')), t('Datei öffnen', 'file', go('#/stuecke', 'oeffne', 'datei')), t('Weitere Wege', 'plus', go('#/stuecke', 'oeffne', 'wege'))),
    block('Werkzeuge', 'stimmen', t('Einstimmen', 'fork', go('#/stimmen', 'stimmTab', 'ein')), t('Referenzton', 'sound', go('#/stimmen', 'stimmTab', 'ton')), t('Intonation prüfen', 'curve', go('#/stimmen', 'stimmTab', 'verlauf')), t('Metronom', 'metro', go('#/metronom')), t('Instrumente', 'horn', go('#/instrumente')), t('Übetagebuch', 'list', go('#/mehr', 'mehrAuf', 'Übetagebuch'))),
    block('Optionen', 'mehr', t('Lautstärke', 'sound', volumeDialog), t('Sicherung', 'share', go('#/mehr', 'mehrAuf', 'Sicherung')), t('Ohne Internet', 'cloud', go('#/mehr', 'mehrAuf', 'Ohne Internet')), t('Update', 'redo', openMenu), matchMedia('(display-mode: standalone)').matches ? null : t('Installieren', 'inst', go('#/mehr', 'mehrAuf', 'Installieren')), t('Alle Einstellungen', 'more', go('#/mehr')))), net));
  return un;
}
