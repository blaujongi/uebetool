// Mehrere Rechenkerne für die Notenerkennung. Der Browser gibt sie nur frei, wenn die Seite abgeschottet geladen ist;
// die Kopfzeilen dafür setzt der Offline-Speicher (sw.js) bei der Adresse mit ?kerne. YouTube braucht die normale Adresse.
const ALONE = 'einkern';
export const single = () => { try { return sessionStorage.getItem(ALONE) === '1'; } catch { return true; } };
/** Mit mehreren Kernen gescheitert: für dieses Fenster nur noch einen benutzen */
export const giveUp = () => { if (!self.crossOriginIsolated || single()) return false; sessionStorage.setItem(ALONE, '1'); return true; };
/** Vor dem Lesen neu laden? Nur von der Stückeliste aus, denn dort geht es danach von selbst weiter. Höchstens ein Versuch. */
export const canSpeedUp = () => !self.crossOriginIsolated && !single() && /^#\/stuecke/.test(location.hash) && !new URLSearchParams(location.search).has('kerne') && !!navigator.serviceWorker?.controller && (navigator.hardwareConcurrency || 1) > 2;
export const speedUp = () => location.replace(`${location.pathname}?kerne${location.hash}`);
/** Zurück zur normalen Adresse; true, wenn die Seite neu lädt */
export function normal() { if (!self.crossOriginIsolated || !/[?&]kerne/.test(location.search)) return false; location.replace(location.pathname + location.hash); return true; }
