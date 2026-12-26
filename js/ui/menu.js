// Hauptmenü ☰: Updates, Sicherung und Version ohne Suchen erreichbar
import { h, fill, icon, dialog, toast, modeSwitch } from './dom.js'; import { VERSION, DATE } from '../version.js'; import { checkUpdate, applyUpdate } from '../offline.js';
export const menuButton = (cls = '', piece = null) => h('button.menubtn' + cls, { 'aria-label': 'Menü', title: 'Menü', onclick: () => openMenu(piece) }, icon(cls === '.dots' ? 'dots' : 'menu'));
export function openMenu(piece = null) {
  if (!piece?.score) piece = null;
  return dialog('Menü', (c) => {
    const out = h('p', { 'aria-live': 'polite', style: 'min-height:24px;margin:0' }, `Version ${VERSION} vom ${DATE}`); const act = h('div');
    const search = async (e) => { const b = e.currentTarget; b.disabled = true; fill(act); const r = await checkUpdate((pc) => { out.textContent = pc === null ? 'Es wird nachgesehen …' : `Neue Version wird geladen, ${pc} % …`; }); b.disabled = false; out.textContent = { neu: 'Eine neue Version ist da. Deine Stücke bleiben erhalten.', aktuell: `Du hast die neueste Version (${VERSION}).`, offline: 'Keine Verbindung zum Internet. Versuche es später noch einmal.', nein: 'Updates kommen hier beim nächsten Öffnen der Seite.' }[r]; if (r === 'neu') fill(act, h('button.pri', { style: 'width:100%', onclick: () => applyUpdate() }, 'Jetzt neu laden')); };
    if (document.body.classList.contains('neu')) { out.textContent = 'Eine neue Version liegt bereit. Sie startet beim nächsten Öffnen von selbst.'; fill(act, h('button.pri', { style: 'width:100%', onclick: () => applyUpdate() }, 'Jetzt schon wechseln')); }
    const go = (to) => () => { c(); location.hash = to; };
    // Im Stück sind Bedienung und die anderen Bereiche hier, damit oben Platz für den Titel bleibt
    const inPiece = /^#\/stueck\//.test(location.hash) ? [h('div.row.sp', h('span', 'Bedienung'), modeSwitch()), h('div.pair', h('button', { onclick: go('#/stimmen') }, icon('fork'), 'Stimmgerät'), h('button', { onclick: go('#/metronom') }, icon('metro'), 'Metronom'))] : null;
    return h('div.col.menu', piece ? h('button', { onclick: async () => { c(); (await import('./output.js')).outputDialog(piece); } }, icon('share'), 'Drucken, PDF, MuseScore') : null, piece ? h('button', { onclick: () => { sessionStorage.setItem('planNoten', piece.id); go('#/plan/tag')(); } }, icon('check'), 'In den Übeplan') : null, inPiece, h('button', { onclick: search }, icon('redo'), 'Nach Updates suchen'), out, act, h('button', { onclick: async () => { c(); try { await (await import('./library.js')).saveBackup(); } catch (x) { toast('Sicherung fehlgeschlagen: ' + x.message, true); } } }, icon('share'), 'Sicherung speichern'), h('button', { onclick: go('#/mehr') }, icon('more'), 'Alle Einstellungen'), h('div.act', h('button', { onclick: () => c() }, 'Schließen')));
  });
}
