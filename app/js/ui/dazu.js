// Weitere Seiten zu einem vorhandenen Stück: ein Tipp öffnet sofort die Kamera, daneben Galerie und PDF
import { fileButton } from './dom.js'; import { cameraOpen } from '../draft.js';
/** on erhält die gewählten Dateien */
export const addButtons = (piece, on, tag = 'button', label = 'Foto dazu') => { const cls = tag.replace(/^button/, ''); return [fileButton(label, 'image/*', on, { capture: 'environment', ic: 'cam', cls, title: `Weitere Seite zu ${piece.title} fotografieren`, open: (v) => cameraOpen(v, { id: piece.id, neu: 1 }).catch(() => {}) }), fileButton('Galerie, PDF', 'image/*,application/pdf', on, { multiple: true, ic: 'file', cls, title: `Weitere Seite zu ${piece.title} aus Galerie oder PDF` })]; };
// Aus dem geöffneten Stück heraus: Die Stückeliste übernimmt die Dateien, damit nichts Ungespeichertes dazwischenkommt
let held = null; export const handOver = (piece, files) => { held = { id: piece.id, files }; location.hash = '#/stuecke'; }; export const takeFiles = () => { const x = held; held = null; return x; };
