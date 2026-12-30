// Notenordner in OneDrive: durchsehen, suchen, antippen, einlesen
import { h, fill, icon, head, toast } from './dom.js'; import { connected, account, signIn, listFolder, searchFolder, loadFile, noteFolder, setNoteFolder } from '../onedrive.js'; import { giveShared } from '../shared.js';
const TOP = [{ id: '', name: 'OneDrive' }]; const mb = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1000))} KB`); const same = (a, b) => a.at(-1).id === b?.at(-1)?.id;
/** Hinweis mit Knopf zum Anmelden, auch für die Seite „Abgleich“ */
export const loginBox = (text, back) => h('div.odlogin', h('p', text), h('button.pri', { onclick: async (e) => { e.currentTarget.disabled = true; try { await signIn(back); } catch (x) { toast(x.message, true); e.target.closest('button').disabled = false; } } }, icon('cloud'), account() ? 'Wieder anmelden' : 'Mit Microsoft anmelden'));
export async function mount(root) {
  const body = h('div'); root.append(h('div.page', head('OneDrive', 'cloud'), body)); let gone = false; let turn = 0;
  if (!connected()) { fill(body, loginBox('Hier öffnest du Noten direkt aus deinem OneDrive. Das Übetool darf deine Dateien nur lesen, nichts ändern oder löschen.', '#/onedrive')); return () => { gone = true; }; }
  let home = await noteFolder(); let trail = home || TOP; const list = h('div', { 'aria-live': 'polite' }); const bar = h('div'); const find = h('input', { type: 'search', placeholder: 'Noten suchen', 'aria-label': 'Noten suchen, auch in Unterordnern', enterKeyHint: 'search', oninput: () => { clearTimeout(timer); timer = setTimeout(show, 450); } }); let timer = 0;
  const open = (t) => { trail = t; clearTimeout(timer); find.value = ''; show(); };
  const take = async (x) => { turn++; fill(list, h('p.note.ok', `„${x.name}“ wird geladen …`)); try { const f = await loadFile(x); if (gone) return; await giveShared([f]); location.hash = '#/geteilt'; } catch (e) { fail(e); } };
  const fail = (e) => { if (!gone) fill(list, e.login ? loginBox('Microsoft fragt etwa einmal am Tag nach. Meist genügt ein Tipp, ohne Kennwort.', '#/onedrive') : h('div.note', h('p', { role: 'alert', style: 'margin:0 0 8px' }, e.message), h('button', { onclick: show }, 'Noch einmal'))); };
  const row = (x) => h('li', h('button.ghost.main.odzeile', { onclick: () => (x.dir ? open([...trail, { id: x.id, name: x.name }]) : take(x)) }, icon(x.dir ? 'folder' : 'file'), h('span', h('b', x.name), h('span.small.mut', x.dir ? (x.n === 1 ? '1 Eintrag' : `${x.n ?? 0} Einträge`) : mb(x.size)))));
  async function show() {
    const my = ++turn; const q = find.value.trim(); const mine = same(trail, home); const at = trail;
    fill(bar, h('nav.odweg', { 'aria-label': 'Ordner' }, at.map((t, i) => (i === at.length - 1 ? h('b', t.name) : [h('button.ghost', { onclick: () => open(at.slice(0, i + 1)) }, t.name), '›']))), at.length > 1 ? h('p.small', mine ? '✓ Dein Notenordner, öffnet sich hier immer zuerst' : h('button', { onclick: async () => { await setNoteFolder(at); home = at; show(); toast('Gemerkt. Dieser Ordner öffnet sich ab jetzt zuerst.'); } }, icon('star'), 'Als Notenordner merken')) : null);
    fill(list, h('p.mut', q ? 'Wird gesucht …' : 'Wird geladen …')); try { const { list: l, foreign } = q ? await searchFolder(at.at(-1).id, q) : await listFolder(at.at(-1).id); if (gone || my !== turn) return; fill(list, l.length ? h('ul.list', l.map(row)) : h('p.mut', q ? 'Nichts gefunden.' : 'Hier sind keine Noten (PDF, Bild oder MusicXML).'), foreign ? h('p.small.mut', 'Ordner, die jemand anderes mit dir teilt, kann das Übetool nicht öffnen. Kopiere die Noten in einen eigenen Ordner.') : null); } catch (e) { if (my === turn) fail(e); }
  }
  fill(body, bar, h('div.odsuche', find), list); show(); return () => { gone = true; clearTimeout(timer); };
}
