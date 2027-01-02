// Bereich „Für Erwachsene“: eine Rechenfrage davor, damit Kinder Gerät und Sicherung nicht aus Versehen verstellen. Kein Passwort, nur eine Bremse.
import { h, dialog, toast } from './dom.js';
export const offen = () => sessionStorage.getItem('erwachsen') === '1';
/** Liefert true, wenn die Frage richtig beantwortet ist. Die Antwort gilt, bis die App geschlossen wird. */
export async function frage(why = 'Hier stellst du Gerät, Sicherung und Offline-Nutzung ein.') {
  if (offen()) return true; const a = 6 + Math.floor(Math.random() * 4); const b = 12 + Math.floor(Math.random() * 7); let good = false;
  await dialog('Für Erwachsene', (c) => { const box = h('input', { type: 'number', inputMode: 'numeric', 'aria-label': `${a} mal ${b}`, style: 'width:110px', onkeydown: (e) => { if (e.key === 'Enter') test(); } }); const test = () => { if (+box.value === a * b) { good = true; sessionStorage.setItem('erwachsen', '1'); c(); } else { box.value = ''; box.focus(); toast('Das stimmt noch nicht.'); } };
    setTimeout(() => box.focus(), 50); return [h('p', why), h('div.row', h('b', `${a} × ${b} =`), box), h('div.act', h('button', { onclick: () => c() }, 'Abbrechen'), h('button.pri', { onclick: test }, 'Weiter'))]; });
  return good;
}
