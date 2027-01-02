// Originalfoto herausgeben: unverändert an eine andere App teilen oder auf dem Gerät speichern
import { h, icon, toast, dialog, download } from './dom.js'; import { getBlob } from '../store.js'; import { fileName } from '../core/naming.js';
const EXT = { 'image/png': 'png', 'image/webp': 'webp' };
export const photoName = (title, i, n, type = '') => `${fileName(title || 'Notenseite')}${n > 1 ? `, Seite ${i + 1}` : ''}, Originalfoto.${EXT[type] || 'jpg'}`;
const canShare = () => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.jpg', { type: 'image/jpeg' })] }); } catch { return false; } };
/** Zwei Knöpfe für ein oder mehrere Fotos. list: [{ blob, name }] */
export function photoButtons(list) {
  const files = list.map((x) => new File([x.blob], x.name, { type: x.blob.type || 'image/jpeg' })); const many = files.length > 1;
  const share = async () => { try { await navigator.share({ files }); } catch (x) { if (x.name !== 'AbortError') toast('Teilen hat nicht geklappt. Nimm „Speichern“, dann liegt das Foto unter „Downloads“.', true); } };
  const save = () => { files.forEach((f, i) => setTimeout(() => download(f, f.name), i * 400)); toast(`${many ? `${files.length} Fotos` : 'Foto'} gespeichert, Ordner „Downloads“.`); };
  return h('div.pair.fotoweg', canShare() ? h('button', { onclick: share }, icon('share'), many ? 'Alle Fotos teilen' : 'Foto teilen') : null, h('button', { onclick: save }, icon('file'), many ? 'Alle Fotos speichern' : 'Foto speichern'));
}
/** Fotos eines gespeicherten Stücks mit Vorschau, auch im einfachen Modus über das Menü erreichbar */
export async function photoDialog(piece) {
  const l = []; for (let i = 0; i < piece.pages.length; i++) { const blob = await getBlob(piece.pages[i]); if (blob) l.push({ blob, i, name: photoName(piece.title, i, piece.pages.length, blob.type) }); } if (!l.length) return toast('Zu diesem Stück ist kein Originalfoto auf diesem Gerät.', true);
  const urls = l.map((x) => URL.createObjectURL(x.blob)); await dialog(l.length > 1 ? 'Originalfotos' : 'Originalfoto', (c) => [h('p.small.mut', { style: 'margin:0 0 8px' }, 'Unverändert, so wie es im Übetool liegt.'), l.length > 1 ? photoButtons(l) : null, l.map((x, k) => h('section.fotoblatt', l.length > 1 ? h('b', `Seite ${x.i + 1}`) : null, h('img.look', { src: urls[k], alt: `Originalfoto Seite ${x.i + 1}` }), photoButtons([x]))), h('div.act', h('button', { onclick: () => c() }, 'Schließen'))]); urls.forEach((u) => URL.revokeObjectURL(u));
}
