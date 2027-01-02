// Erinnerung an den Abgleich: nach Änderungen auf Start und Stückeliste, nie beim Üben. Bis abgeglichen, bestätigt oder ignoriert ist.
import { h, icon, dialog, check, toast } from './dom.js'; import { due, ignore, remindOn } from '../abgleich.js';
const names = (l) => { const t = [...new Set(l.map((x) => x.title))]; return t.length < 3 ? t.join(' und ') : `${t[0]}, ${t[1]} und ${t.length - 2} weitere`; };
async function guide(d, redraw) {
  const o = d.peer?.name || 'andere Gerät'; const am = d.peer ? `Am Gerät „${o}“` : 'Am anderen Gerät'; let aus = false; const r = await dialog(d.peer ? `Mit „${o}“ abgleichen` : 'Geräte abgleichen', (c) => [h('p.small', `Nur hier: ${names(d.list)}.`),
    h('ol.abgleichweg', h('li.dort', h('b', am), ` Übetool öffnen, oben „Experte“ wählen. Auf der Startseite „Abgleich“ und dann „Code scannen“ antippen. Beide Geräte brauchen dasselbe WLAN, ein VPN muss aus sein.`), h('li.hier', h('b', 'An diesem Gerät'), ' Unten „Code zeigen“ antippen und den Code mit dem anderen Gerät scannen.'), h('li.hier', h('b', 'An diesem Gerät'), ' „Weiter: Antwort scannen“ antippen und den Code vom anderen Gerät scannen. Fertig, wenn „Abgleich fertig“ erscheint.')),
    check('Nicht mehr erinnern', false, (v) => { aus = v; }), h('div.act', h('button', { onclick: () => c('ignorieren') }, 'Ignorieren'), h('button', { onclick: () => c('erledigt') }, 'Schon erledigt'), h('button.pri', { onclick: () => c('los') }, 'Code zeigen'))]);
  if (aus && r) { await remindOn(false); toast('Die Erinnerung ist aus. Einschalten: unter „Abgleich“.'); } if (r === 'los') { sessionStorage.setItem('abgleichStart', '1'); location.hash = '#/abgleich'; return; } if (r) { await ignore(d.list, r === 'ignorieren'); redraw(); }
}
/** Hinweiszeile oder null */
export async function syncNote(redraw) {
  const d = await due().catch((e) => { console.warn(e); return null; }); if (!d) return null; const text = d.peer ? `Noch nicht auf „${d.peer.name}“: ${names(d.list)}.` : 'Deine Stücke sind nur auf diesem Gerät. Nutzt du noch ein zweites?';
  return h('div.note.row.sp.syncnote', h('span', text), h('span.row', h('button.pri', { onclick: () => guide(d, redraw) }, icon('sync'), 'Abgleichen'), h('button.ghost', { onclick: async () => { await ignore(d.list, true); redraw(); } }, 'Ignorieren')));
}
