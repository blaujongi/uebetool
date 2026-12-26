// Installieren als App. Nur eine installierte App steht auf Android im Menü „Teilen“. Muss gleich beim Start geladen sein, sonst ist das Angebot des Browsers verpasst.
let offer = null; const subs = new Set(); let known = false;
/** Läuft die Seite gerade als installierte App? */
export const asApp = () => ['standalone', 'minimal-ui', 'window-controls-overlay'].some((m) => matchMedia(`(display-mode: ${m})`).matches);
const state = () => ({ app: asApp(), can: !!offer, known, android: /Android/i.test(navigator.userAgent) }); const tell = () => { for (const f of subs) f(state()); };
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; tell(); }); addEventListener('appinstalled', () => { offer = null; known = true; tell(); });
navigator.getInstalledRelatedApps?.().then((l) => { known ||= l.length > 0; tell(); }).catch(() => {});
export function onInstall(f) { subs.add(f); f(state()); return () => subs.delete(f); }
/** Fragt über den Browser nach; wahr, wenn installiert wird */
export async function install() { const e = offer; if (!e) return false; offer = null; await e.prompt(); const yes = (await e.userChoice).outcome === 'accepted'; tell(); return yes; }
