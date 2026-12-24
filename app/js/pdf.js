// PDF-Seiten auf dem Gerät in Bilder umwandeln (pdf.js, wird erst bei Bedarf geladen)
import { toPages } from './spread.js';
const at = (p) => new URL('../vendor/pdf/' + p, import.meta.url).href;
export const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
/** Öffnet ein PDF. ask(falsch) fragt nach dem Kennwort und liefert undefined bei Abbruch. */
export async function openPdf(file, ask) {
  const lib = await import('../vendor/pdf/pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc = at('pdf.worker.min.mjs');
  const task = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), wasmUrl: at('wasm/'), standardFontDataUrl: at('fonts/'), isEvalSupported: false }); let left = false;
  task.onPassword = async (give, why) => { const w = await ask(why === lib.PasswordResponses.INCORRECT_PASSWORD); if (w === undefined) { left = true; task.destroy(); } else give(w); };
  let doc; try { doc = await task.promise; } catch (e) { if (left) return null; console.warn('PDF', e); throw new Error(`Dieses PDF lässt sich nicht öffnen: ${file.name}`); }
  /** Seite n (ab 1) als Leinwand, längere Seite `size` Bildpunkte */
  const canvas = async (n, size) => { const page = await doc.getPage(n); const v = page.getViewport({ scale: 1 }); const viewport = page.getViewport({ scale: size / Math.max(v.width, v.height) }); const c = document.createElement('canvas'); c.width = Math.round(viewport.width); c.height = Math.round(viewport.height); await page.render({ canvas: c, viewport, background: '#fff' }).promise; page.cleanup(); return c; };
  // Querformat kann eine Doppelseite sein: größer zeichnen, damit jede Hälfte scharf genug bleibt
  return { pages: doc.numPages, canvas, image: async (n) => { const v = (await doc.getPage(n)).getViewport({ scale: 1 }); const wide = v.width > v.height * 1.1; const c = await canvas(n, wide ? 3800 : 2600); const l = await (wide ? toPages(c) : toPages(c, null)); c.width = 0; return l; }, close: () => task.destroy() };
}
/** „3-5, 8“ → [3, 4, 5, 8]; null bei Unsinn */
export function pageList(text, max) { const out = new Set(); for (const x of text.replace(/\s*[-–—]\s*/g, '-').split(/[,;\s]+/).filter(Boolean)) { const m = /^(\d+)(?:-(\d+))?$/.exec(x); if (!m) return null; const a = +m[1]; const b = +(m[2] || m[1]); if (a < 1 || b > max || b < a) return null; for (let i = a; i <= b; i++) out.add(i); } return [...out].sort((a, b) => a - b); }
