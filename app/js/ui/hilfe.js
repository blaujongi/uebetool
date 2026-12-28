// Hilfen: kurze Erklärung je Seite mit Vorlesen, Name und Griff einer Note, eigene Grifftabelle
import { h, fill, icon, dialog, toast, undoToast, fileButton } from './dom.js'; import { setting, saveSetting, del } from '../store.js'; import { griff, knows } from '../core/griffe.js'; import { germanStep, writtenMidi, pitchName, soundingMidi } from '../core/model.js'; import { audio, A, loadSound, playNote } from '../audio/engine.js';
const TEXT = {
  'Übetool': ['Tippe auf „Heute üben“, wenn du gleich loslegen willst.', 'Unter „Meine Stücke“ holst du neue Noten mit der Kamera und öffnest deine Stücke.', '„Stimmen“ zeigt dir, ob dein Ton passt. „Metronom“ klickt dir das Tempo.', 'Alles andere findest du unter „Mehr“.'],
  'Heute üben': ['Hier stehen deine Aufgaben für heute.', 'Tippe auf „Üben“. Spielst du eine Aufgabe ganz durch, bekommst du einen Stern.', 'Hast du ohne das Übetool geübt, tippe auf die Sterne.', 'Mit „Aufgabe festlegen“ kommt etwas Neues dazu.'],
  'Meine Stücke': ['Hier liegen deine Noten. Tippe auf ein Stück, dann kannst du es üben.', 'Mit „Foto oder PDF“ holst du neue Noten: Lege das Blatt flach hin und fotografiere gerade von oben.'],
  Metronom: ['Das Metronom klickt gleichmäßig. Spiele jeden Schlag genau mit dem Klick.', 'Mit Minus und Plus wird es langsamer oder schneller. Du kannst auch auf die Zahl tippen.', 'Fange langsam an und werde erst schneller, wenn alles klappt.'],
  Stimmgerät: ['Spiele einen langen Ton. Der Zeiger zeigt dir, ob er zu tief oder zu hoch ist.', 'Steht der Zeiger in der Mitte, stimmt der Ton.', 'Bei „Referenzton“ hörst du einen Ton zum Vergleichen.', 'Die Tonnamen sind so, wie der Ton klingt. Bei manchen Instrumenten, zum Beispiel Klarinette oder Trompete, heißt er in deinen Noten anders. Tippe dann auf „Transponiert“.', '„Intonation“ heißt: Wie genau triffst du die Tonhöhe? Dort spielst du frei und siehst danach den Verlauf.'],
  Mehr: ['Hier ist alles, was du nicht jeden Tag brauchst.', '„Aufgabe festlegen“ ist für dich, deine Eltern oder deine Lehrkraft.', '„Sicherung“ speichert deine Stücke, falls das Gerät kaputtgeht.', 'Oben rechts schaltest du auf „Experte“ um. Dort gibt es alle Einstellungen.'],
  Übungen: ['Hier findest du Tonleitern und Übungen zum Einspielen, passend zu deinem Instrument.', 'Unter „Einspielen“ steht ein fertiges Programm. Unter „Tonleitern“ tippst du auf eine Zeile, um sie zu ändern.', 'Dann auf „Start“. Eigene Übungen kannst du unter „Eigene“ fotografieren.'],
  Fortschritt: ['Hier siehst du, wie du in den letzten Wochen besser geworden bist.', 'Schwere Takte stehen in einer Liste. Tippe darauf und übe sie langsam.'],
  Gemischt: ['Beim gemischten Üben wechseln sich mehrere Stellen ab.', 'Das ist anstrengender, aber du merkst dir die Stellen besser.'],
  Abgleich: ['So bekommen zwei Geräte denselben Stand.', 'Beide müssen im selben WLAN sein. Lass dir beim ersten Mal von einem Erwachsenen helfen.'],
  Instrumente: ['Hier stellst du ein, wie das Übetool dein Instrument hört.', 'Der Test dauert ein paar Minuten. Danach erkennt das Übetool deine Töne besser.'],
  Übeplan: ['Hier planst du, was du wann übst.', 'Tippe auf das Plus neben einem Bereich und trage etwas ein.'],
};
/** Vorlesen mit der Stimme des Geräts; ohne deutsche Stimme bleibt der Text zum Lesen */
let speaking = null; export const quiet = () => { if (speaking) { speaking = null; speechSynthesis.cancel(); } };
export function readAloud(text) {
  const S = globalThis.speechSynthesis; if (!S) return null; const b = h('button.vorlesen', { 'aria-pressed': 'false', onclick: () => { if (speaking) { quiet(); return draw(); } const u = new SpeechSynthesisUtterance(typeof text === 'function' ? text() : text); u.lang = 'de-DE'; u.rate = 0.92; const v = S.getVoices().find((x) => /^de/i.test(x.lang)); if (v) u.voice = v; speaking = u; u.onend = () => { if (speaking === u) speaking = null; draw(); }; u.onerror = (e) => { const mine = speaking === u; if (mine) speaking = null; draw(); if (mine && !/interrupted|canceled/.test(e.error)) toast('Dieses Gerät kann gerade nicht vorlesen.', true); }; S.speak(u); draw(); } }); const draw = () => { fill(b, icon(speaking ? 'stop' : 'sound'), speaking ? 'Still' : 'Vorlesen'); b.setAttribute('aria-pressed', String(!!speaking)); }; draw(); return b;
}
export async function explain(title, lines, extra = null) { await dialog(title, (c) => [h('div.erklaerung', lines.map((l) => h('p', l))), extra, h('div.act', readAloud(lines.join(' ')), h('button.pri', { onclick: () => c() }, 'Alles klar'))]); quiet(); }
export const hasHelp = (title) => !!TEXT[title]; export const pageHelp = (title) => explain(title === 'Übetool' ? 'So geht es' : title, TEXT[title]);

/* ---------- Name und Griff ---------- */
export const noteName = (p) => germanStep(p.s, p.a); const BILD = (p) => 'griffbild:' + (p.base || p.id);
export function griffView(g) {
  const dot = (on, t) => h('i' + (on === 'halb' ? '.halb' : on ? '.gedrueckt' : ''), t); const pic = g.kind === 'ventile' ? h('div.ventile', g.thumb ? h('span.daumen', dot(true, 'D'), h('small', 'Daumen')) : null, Array.from({ length: g.count }, (_, i) => dot(g.down.includes(i + 1), i + 1))) : g.kind === 'zug' ? h('div.zug', Array.from({ length: 7 }, (_, i) => dot(i + 1 === g.pos, i + 1)))
    : h('div.loecher', [['Links', g.left], ['Rechts', g.right]].map(([n, l]) => h('div', h('small', n), l.map((c) => dot(c === '0' ? 'halb' : c !== '-', '')))));
  return h('div.griff', { role: 'img', 'aria-label': g.text }, pic);
}
/** Eigenes Bild der Grifftabelle, je Instrument; liegt in den Einstellungen und damit auch in der Sicherung */
async function shrink(f) { const b = await createImageBitmap(f, { imageOrientation: 'from-image' }); const k = Math.min(1, 1600 / Math.max(b.width, b.height)); const c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.82); }
export async function chart(p) {
  const url = await setting(BILD(p), ''); if (url) { await dialog('Grifftabelle', (c) => [h('div.tabelle', h('img', { src: url, alt: `Grifftabelle für ${p.name}`, onclick: (e) => e.currentTarget.classList.toggle('gross') })), h('p.small.mut', 'Antippen vergrößert.'), h('div.act', h('button.danger', { onclick: async () => { await del('settings', BILD(p)); c(); undoToast('Bild entfernt.', () => saveSetting(BILD(p), url)); } }, 'Entfernen'), h('button.pri', { onclick: () => c() }, 'Schließen'))]); return; }
  const take = async ([f]) => { try { await saveSetting(BILD(p), await shrink(f)); shut?.(); await chart(p); } catch { toast('Dieses Bild lässt sich nicht öffnen.', true); } }; let shut; await dialog('Grifftabelle', (c) => { shut = c; return [h('p', `Fotografiere die Grifftabelle aus deinem Notenheft. Dann ist sie beim Üben immer da, für ${p.name}.`), h('div.row', fileButton('Fotografieren', 'image/*', take, { capture: 'environment', ic: 'cam', cls: '.pri' }), fileButton('Bild wählen', 'image/*', take, { ic: 'file' })), h('div.act', h('button', { onclick: () => c() }, 'Schließen'))]; });
}
/** Eine Note erklärt: Name, Griff, anhören. why: Rückmeldung aus dem letzten Durchlauf */
export async function noteHelp({ ev, part, prof, why = '', edit }) {
  const ps = [...ev.p].sort((a, b) => writtenMidi(a) - writtenMidi(b)); const name = ps.map(noteName).join(' + '); const g = ps.length === 1 ? griff(prof, writtenMidi(ps[0])) : null;
  const hear = async () => { try { await audio(); const set = await loadSound(prof); const t = A.ctx.currentTime + 0.05; for (const p of ps) playNote(set, soundingMidi(p, part, ev), t, t + 1.6, { vel: 0.8 }); } catch (e) { toast('Ton nicht möglich: ' + e.message, true); } };
  let next = null; await dialog(`Die Note heißt ${name}`, (c) => [h('p.small.mut', { style: 'margin:0' }, `Genau: ${ps.map(pitchName).join(' + ')}`), why ? h('p.tippkasten', why) : null, g ? [griffView(g), h('p.grifftext', g.text), g.note ? h('p.small.mut', g.note) : null] : null, h('div.row.zwei', h('button', { onclick: hear }, icon('sound'), 'Anhören'), g || prof.poly || prof.pitched === false || prof.id === 'gesang' ? readAloud(`Die Note heißt ${name}. ${g?.text || ''}`) : h('button', { onclick: () => { next = () => chart(prof); c(); } }, icon('list'), 'Grifftabelle')), h('div.act', edit ? h('button.ghost', { onclick: () => { next = edit; c(); } }, 'Note ändern') : null, h('button.pri', { onclick: () => c() }, 'Schließen'))]); quiet(); next?.();
}
export const UNDER = (p) => [['', 'Nichts'], ['namen', 'Notennamen'], ...(knows(p) && griff(p, Math.round((p.range[0] + p.range[1]) / 2) - (p.tr || 0))?.kind !== 'loecher' ? [['griffe', p.id === 'posaune' || p.base === 'posaune' ? 'Lagen' : 'Ventile']] : [])];
