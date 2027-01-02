// Kacheln zu allen Werkzeugen und Optionen: im Expertenmodus auf der Startseite, im einfachen Modus unter „Mehr“
import { h, icon, tile } from './dom.js'; import { openMenu } from './menu.js'; import { volumeDialog } from './volume.js'; import { asApp } from '../install.js';
export const goTo = (hash, key, val) => () => { if (key) sessionStorage.setItem(key, val); location.hash = hash; };
export const link = (label, ic, act, cls) => { const e = tile(label, icon(ic), false, act); e.removeAttribute('aria-pressed'); if (cls) e.classList.add(cls); return e; };
export const block = (title, ic, area, ...tiles) => h('section.hblock.a-' + area, h('h2', icon(ic), title), h('div.tiles', tiles)); const t = link; const go = goTo;
/** Startseite im Expertenmodus */
export const expertBlocks = (prize) => [
  block('Noten', 'book', 'stuecke', t('Foto oder PDF', 'cam', go('#/stuecke', 'oeffne', 'foto'), 'go'), t('Stücke', 'book', go('#/stuecke')), t('Übungen', 'scale', go('#/uebungen')), t('Datei', 'file', go('#/stuecke', 'oeffne', 'datei')), t('Weiteres', 'plus', go('#/stuecke', 'oeffne', 'wege'))),
  block('Werkzeuge', 'horn', 'stimmen', t('Stimmgerät', 'fork', go('#/stimmen', 'stimmTab', 'ein')), t('Metronom', 'metro', go('#/metronom')), t('Instrumente', 'horn', go('#/instrumente')), t('Aufnahmen', 'mic', go('#/aufnahmen')), t('Heute üben', 'check', go('#/heute')), t('Übeplan', 'list', go('#/plan/tag')), t('Übetagebuch', 'pen', go('#/plan/tagebuch')), prize?.on === false ? null : t('Ziele', 'star', go('#/plan/ziele')), t('Fortschritt', 'kurve', go('#/fortschritt')), t('Gemischt üben', 'mix', go('#/mischen'))),
  block('Optionen', 'tune', 'mehr', t('Lautstärke', 'sound', volumeDialog), t('Abgleich', 'sync', go('#/abgleich')), t('Sicherung', 'share', go('#/mehr', 'mehrAuf', 'Sicherung')), t('Offline-Nutzung', 'cloud', go('#/mehr', 'mehrAuf', 'Offline-Nutzung')), t('Update', 'redo', openMenu), asApp() ? null : t('Installation', 'inst', go('#/mehr', 'mehrAuf', 'Installation')), t('Einstellungen', 'more', go('#/mehr')))];
/** Seite „Mehr“ im einfachen Modus: alles, was nicht auf der Startseite steht. task(): Aufgabe festlegen */
export const simpleBlocks = (prize, task) => [
  block('Üben', 'star', 'stimmen', t('Aufgabe festlegen', 'plus', task), t('Übungen', 'scale', go('#/uebungen')), t('Gemischt üben', 'mix', go('#/mischen')), t('Übeplan', 'list', go('#/plan/tag')), t('Übetagebuch', 'pen', go('#/plan/tagebuch')), prize?.on === false ? null : t('Ziele', 'star', go('#/plan/ziele')), t('Fortschritt', 'kurve', go('#/fortschritt')), t('Aufnahmen', 'mic', go('#/aufnahmen'))),
  block('Noten', 'book', 'stuecke', t('Foto oder PDF', 'cam', go('#/stuecke', 'oeffne', 'foto')), t('Datei', 'file', go('#/stuecke', 'oeffne', 'datei')), t('Weiteres', 'plus', go('#/stuecke', 'oeffne', 'wege')), t('Instrumente', 'horn', go('#/instrumente')))];
/** Steht unter „Für Erwachsene“ */
export const deviceBlock = (open) => [
  block('Gerät', 'tune', 'mehr', t('Lautstärke', 'sound', volumeDialog), t('Abgleich', 'sync', go('#/abgleich')), t('Sicherung', 'share', () => open('Sicherung')), t('Offline-Nutzung', 'cloud', () => open('Offline-Nutzung')), t('Update', 'redo', openMenu), asApp() ? null : t('Installation', 'inst', () => open('Installation')))];
