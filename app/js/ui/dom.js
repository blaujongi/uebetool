import { withMic } from './voice.js'; import { spokenTempo } from '../core/diktat.js'; import { wordNumber } from '../core/sections.js';
import { volumeButton } from './volume.js'; import { menuButton } from './menu.js'; import { voiceInput, stopDictation } from './voice.js';
/** Element bauen: h('button.pri', {onclick}, 'Text', kind…) */
export function h(sel, attrs, ...kids) {
  const [t, ...cls] = sel.split('.'); const e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs.nodeType || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k in e && !['list', 'type', 'style', 'width', 'height'].includes(k)) e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  if (sel.startsWith('button') && !attrs?.type) e.type = 'button';
  for (const c of kids.flat(9)) if (c !== null && c !== undefined && c !== false) e.append(c); return e;
}
/** Inhalt ersetzen; leere Angaben (null, false) werden ausgelassen */
export const fill = (e, ...kids) => e.replaceChildren(...kids.flat(9).filter((k) => k !== null && k !== undefined && k !== false && k !== ''));
/** Meldungen stehen im Stück unter Titel, Reitern und Taktwahl, damit dort nichts verdeckt ist */
const platz = () => { const box = document.getElementById('toasts'); const unten = document.body.classList.contains('playing') || document.querySelector('dialog[open]') || !document.querySelector('.prac .wahl') ? 0 : Math.max(0, ...[...document.querySelectorAll('.piece > .top, .piece > .tabs, .piece .wahl')].filter((e) => e.offsetHeight).map((e) => e.getBoundingClientRect().bottom)); box.style.top = unten && unten < innerHeight * 0.6 ? `${Math.round(unten) + 8}px` : ''; }; const zeige = (t) => { document.getElementById('toasts').append(t); platz(); setTimeout(platz, 500); };
export function toast(msg, err = false, ms = 3800) { const t = h('div.toast' + (err ? '.err' : ''), msg); zeige(t); setTimeout(() => t.remove(), err ? 7000 : ms); }
/** Meldung mit „Rückgängig“; verschwindet beim Verlassen der Ansicht, damit nichts in ein inzwischen geändertes Stück zurückgeschrieben wird */
export function undoToast(msg, undo, ms = 9000, label = 'Rückgängig') {
  const off = () => { clearTimeout(timer); removeEventListener('hashchange', off); t.remove(); }; const t = h('div.toast.undo', { role: 'status' }, h('span', msg), h('button', { onclick: () => { off(); undo(); } }, label));
  const timer = setTimeout(off, ms); addEventListener('hashchange', off); document.querySelectorAll('.toast.undo').forEach((x) => x.remove()); zeige(t);
}
/** Langes Drücken (Finger, Stift) oder Rechtsklick. Der Klick beim Loslassen gilt nicht: er träfe das eben geöffnete Menü und schlösse es */
export function onHold(el, f) {
  let at = 0; let timer = 0; let p = null; const stop = () => { clearTimeout(timer); p = null; };
  const eat = (e) => { e.preventDefault(); e.stopImmediatePropagation(); }; const fire = (touch) => { stop(); if (Date.now() - at < 1000) return; at = Date.now(); if (touch) { addEventListener('click', eat, true); const end = () => { for (const k of ['pointerup', 'pointercancel']) removeEventListener(k, end, true); setTimeout(() => removeEventListener('click', eat, true), 80); }; for (const k of ['pointerup', 'pointercancel']) addEventListener(k, end, true); } f(); };
  el.addEventListener('pointerdown', (e) => { stop(); if (e.pointerType === 'mouse') return; p = [e.clientX, e.clientY]; timer = setTimeout(() => fire(true), 550); }); el.addEventListener('pointermove', (e) => { if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) > 10) stop(); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(k, stop);
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); fire(!!p); }); el.classList.add('halten'); return el;
}
/** Nächster durch fünf teilbarer Wert in Richtung d */
export const snap5 = (n, d) => (d > 0 ? Math.floor(n / 5) * 5 + 5 : Math.ceil(n / 5) * 5 - 5);
/** Knöpfe − und +: Tippen ruft f(false) für einen Schritt, Halten wiederholt f(true) für große Schritte */
export function holdStep(f) {
  let t = 0; const stop = () => { clearTimeout(t); clearInterval(t); for (const k of ['pointerup', 'pointercancel', 'blur']) removeEventListener(k, stop); };
  const go = (e) => { if (e.button) return; stop(); f(false); t = setTimeout(() => { f(true); t = setInterval(() => f(true), 260); }, 450); for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, stop); };
  return { onpointerdown: go, oncontextmenu: (e) => e.preventDefault(), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { f(false); e.preventDefault(); } } };
}
/**
 * Dialog; build(close) liefert Inhalt. Ergebnis über close(wert). Tippen daneben schließt nur reine Auswahldialoge, nie solche mit
 * Eingaben. back: Zurück-Taste und Esc; liefert back true, bleibt der Dialog offen.
 */
export function dialog(title, build, { keep = false, back } = {}) {
  return new Promise((ok) => {
    const d = h('dialog', { 'aria-label': title }); let over = false; const close = (v) => { if (over) return; over = true; d.close(); d.remove(); ok(v); }; d.append(h('h2', title), ...[build(close)].flat(9).filter(Boolean));
    d.addEventListener('cancel', (e) => { if (e.target !== d) return; e.preventDefault(); if (!back?.()) close(undefined); });
    // Chrome darf die Zurück-Taste durchsetzen: wieder öffnen, wenn der Dialog bleiben soll
    d.addEventListener('close', () => { if (over) return; if (back?.()) d.showModal(); else close(undefined); });
    d.addEventListener('click', (e) => { if (e.target !== d || keep || d.querySelector('input,textarea,select')) return; const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(undefined); }); document.body.append(d); d.showModal();
  });
}
export const confirmBox = (title, text, yes = 'Ja', danger = false) => dialog(title, (c) => [h('p', text), h('div.act', h('button', { onclick: () => c(false) }, 'Abbrechen'), h('button.' + (danger ? 'danger' : 'pri'), { onclick: () => c(true) }, yes))]);
/** Eine Texteingabe, wahlweise getippt oder diktiert */
export const prompt2 = async (title, label, value = '', go = 'Übernehmen') => { const v = await dialog(title, (c) => { const f = voiceInput({ value, label, onenter: () => c(f.input.value.trim()) }); setTimeout(() => f.input.select(), 50); return [h('label.f', label, f), h('div.act', h('button', { onclick: () => c(undefined) }, 'Abbrechen'), h('button.pri', { onclick: () => c(f.input.value.trim()) }, go))]; }); stopDictation(); return v; };
const P = { lupe: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13M15.3 15.3L21 21', pause: 'M8 5v14M16 5v14', kopf: 'M4 15v-3a8 8 0 0 1 16 0v3M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z', weg: 'M6 6l12 12M18 6L6 18', ablage: 'M4 5h16v4H4zM6 9v10h12V9M10 13h4', auf: 'M9 5l7 7-7 7', zu: 'M5 9l7 7 7-7', sync: 'M4 5h7v11H4zM14 9h6v10h-6zM13 5h3a2 2 0 0 1 2 2M11 19H8a2 2 0 0 1-2-1', kurve: 'M4 4v16h16M7 15l4-5 3 3 5-7', mix: 'M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3', scale: 'M3 18h4v-3h4v-3h4V9h4V6h2M3 21h18', pause: 'M8 5v14M16 5v14', anfang: 'M6 5v14M19 6l-9 6 9 6z', spalte: 'M4 5h16v14H4zM14 5v14', leiste: 'M4 5h16v14H4zM4 14h16', home: 'M4 11l8-7 8 7M6 10v10h4v-6h4v6h4V10', cloud: 'M7 18a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500-1A4.500 4.500 0 0 1 17 18zM9.500 13.500l2 2 3.500-4', inst: 'M12 4v10M8 10l4 4 4-4M5 19h14', dots: 'M12 5h.01M12 12h.01M12 19h.01', menu: 'M4 7h16M4 12h16M4 17h16', tune: 'M4 7h9M19 7h1M16 4v6M4 17h1M11 17h9M8 14v6', lasso: 'M12 4c5 0 9 2.500 9 6s-4 6-9 6-9-2.500-9-6 4-6 9-6zM7 15c-2 1-2 4 0 4s3 1 2 3', mute: 'M4 9v6h4l5 4V5L8 9zM16 9l6 6M22 9l-6 6', back: 'M15 5l-7 7 7 7', book: 'M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z', tool: 'M12 3v18M7 21h10M12 3l5 18M12 3L7 21M12 14l6-8', horn: 'M2 9v4M2 11h12c3 0 5-1.500 7-4v8c-2-2.500-4-4-7-4M6 11V7M9 11V7M12 11V7M6 11c-3 6 9 6 6 0', more: 'M5 12h.01M12 12h.01M19 12h.01', play: 'M7 4l13 8-13 8z', stop: 'M6 6h12v12H6z', plus: 'M12 5v14M5 12h14', cam: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8', file: 'M6 3h8l4 4v14H6zM14 3v4h4', tasten: 'M3 6h18v12H3zM7 10h0M11 10h0M15 10h0M18 10h0M7 14h0M10 14h6M18 14h0', pen: 'M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3', undo: 'M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2', redo: 'M15 7l5 5-5 5M20 12H10a5 5 0 0 0 0 10h2', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM6 11a6 6 0 0 0 12 0M12 17v4', folder: 'M3 6h6l2 2h10v11H3z', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', erase: 'M9 20h11M5 16l9-11 6 5-8 10H9z', copy: 'M8 8h12v12H8zM16 8V4H4v12h4', share: 'M12 15V3M8 7l4-4 4 4M5 13v7h14v-7', check: 'M4 12l5 6L20 6', metro: 'M9 3h6l4 18H5zM12 15l6-10M7 15h10', fork: 'M8 3v7a4 4 0 0 0 8 0V3M12 14v7', sound: 'M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11', flash: 'M13 2L5 14h6l-1 8 9-13h-6z', vibr: 'M8 4h8v16H8zM4.5 9v6M1.5 10.5v3M19.5 9v6M22.5 10.5v3', sweep: 'M3 5h18v14H3zM10 5v14M10 12h7M14.5 9.5L17 12l-2.5 2.5', torch: 'M8 3h8v4l-2 3v11h-4V10L8 7zM12 12v2', star: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2-5.6-3.2-5.6 3.2 1.3-6.2L3 9.5l6.3-.7z', guitar: 'M20 4l-7 7M13 11a4 4 0 0 0-5 1c-1 1-3 1-4 2.500a4 4 0 0 0 5.500 5.500c1.500-1 1.500-3 2.500-4a4 4 0 0 0 1-5zM18 3l3 3', heart: 'M4 5h16M4 12h10M4 19h7', key: 'M4 5h16v14H4zM9 5v8M15 5v8M9 13v6M15 13v6', bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 11v2h7v-2A6 6 0 0 0 12 3z', loop: 'M5 12V9a2 2 0 0 1 2-2h11M15 4l3 3-3 3M19 12v3a2 2 0 0 1-2 2H6M9 20l-3-3 3-3' };
export function icon(n) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); for (const [k, v] of Object.entries({ d: P[n], fill: n === 'play' || n === 'stop' ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': n === 'more' || n === 'dots' ? 3 : 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) p.setAttribute(k, v); s.append(p); return s; }
export const seg = (opts, val, on) => { const e = h('div.seg'); const draw = () => fill(e, ...opts.map(([v, l]) => h('button' + (v === val ? '.on' : ''), { 'aria-pressed': String(v === val), onclick: () => { val = v; draw(); on(v); } }, l))); draw(); e.set = (v) => { val = v; draw(); }; return e; };
export const num = (label, val, on, o = {}) => { const i = h('input', { type: 'number', inputMode: 'numeric', value: val, min: o.min, max: o.max, step: o.step || 1, onchange: () => { let v = +i.value; if (!Number.isFinite(v)) v = val; v = Math.min(o.max ?? 1e9, Math.max(o.min ?? -1e9, v)); i.value = v; on(v); } }); const l = h('label.f', label, i); l.set = (v) => { i.value = v; }; return l; };
export const check = (label, val, on) => h('label.c', h('input', { type: 'checkbox', checked: !!val, onchange: (e) => on(e.target.checked) }), h('span', label));
export const select = (label, opts, val, on) => { const s = h('select', { onchange: () => on(s.value) }, opts.map(([v, l]) => h('option', { value: v, selected: String(v) === String(val) }, l))); return label ? h('label.f', label, s) : s; };
/** Notenzeichen eines Schlags, Länge q in Vierteln; Halbe und Ganze gezeichnet, weil vielen Geräten diese Zeichen fehlen */
export function noteSign(q, name = '') {
  const t = { 0.25: '♬', 0.5: '♪', 0.75: '♪.', 1: '♩', 1.5: '♩.' }[q]; if (t) return t; const dot = q === 3 || q === 6; const base = dot ? (q * 2) / 3 : q; if (base !== 2 && base !== 4) return 'Takt';
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); for (const [k, v] of Object.entries({ viewBox: `0 0 ${dot ? 15 : 10} 20`, class: 'nz', role: 'img', 'aria-label': name || (base === 2 ? 'Halbe' : 'Ganze') })) s.setAttribute(k, v); const el = (n, a) => { const e = document.createElementNS(s.namespaceURI, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); s.append(e); };
  el('ellipse', { cx: 5, cy: 16, rx: 3.9, ry: 2.6, transform: 'rotate(-24 5 16)', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 }); if (base === 2) el('path', { d: 'M9 15V1', stroke: 'currentColor', 'stroke-width': 1.3 }); if (dot) el('circle', { cx: 13, cy: 16, r: 1.4, fill: 'currentColor' }); return s;
}
/** Tempo als Zahl eintippen. unit: Schlag in Worten, z. B. „Viertel“ */
export async function askBpm(now, { min = 20, max = 240, unit = 'Viertel', beats = null } = {}) {
  return dialog('Tempo eingeben', (c) => {
    // beats: { list: [[mode, Beschriftung]], now, of(mode) → { q, name, lo, hi } }; Ergebnis dann { v, mode }
    let mode = beats?.now; let typed = false; let u = beats ? beats.of(mode) : { q: 1, name: unit, lo: min, hi: max }; const quarters = now * u.q; const name = h('span'); const err = h('p.small.bad', { role: 'alert', hidden: true, style: 'margin:0' });
    const label = () => { name.textContent = `${u.name} pro Minute`; i.setAttribute('aria-label', `Tempo, ${u.name} pro Minute`); err.hidden = true; };
    const go = () => { const v = Math.round(+i.value.replace(',', '.')); if (i.value.trim() && v >= u.lo && v <= u.hi) c(beats ? { v, mode } : v); else { err.textContent = `Bitte eine Zahl von ${u.lo} bis ${u.hi} eingeben.`; err.hidden = false; i.select(); } };
    const i = h('input.bpmfeld', { type: 'text', inputMode: 'numeric', enterKeyHint: 'done', autocomplete: 'off', maxLength: 5, value: String(Math.round(now)), autofocus: true, onfocus: () => i.select(), oninput: () => { typed = true; err.hidden = true; }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } } });
    // Anderer Schlag: gleich schnell umrechnen; eine schon eingetippte Zahl bleibt und gilt für den neuen Schlag
    const pick = (m) => { mode = m; u = beats.of(m); if (!typed) i.value = String(Math.max(u.lo, Math.min(u.hi, Math.round(quarters / u.q)))); label(); zug(); i.focus(); i.select(); };
    /* Schieberegler mit − und +; Eintippen bleibt möglich */ const set = (v) => { i.value = String(Math.max(u.lo, Math.min(u.hi, v))); typed = true; err.hidden = true; zug(); }; const jetzt = () => Math.round(+i.value.replace(',', '.')) || Math.round(now);
    const regler = h('input', { type: 'range', step: 1, 'aria-label': 'Tempo schieben', oninput: () => { i.value = regler.value; typed = true; err.hidden = true; } }); function zug() { regler.min = u.lo; regler.max = Math.min(u.hi, Math.max(240, jetzt())); regler.value = jetzt(); } i.addEventListener('input', () => zug()); const fein = (d, t, l) => h('button', { 'aria-label': l, title: 'Tippen 1, Halten 5', ...holdStep((big) => set(big ? (Math.round(jetzt() / 5) + d) * 5 : jetzt() + d)) }, t);
    label(); zug(); queueMicrotask(() => { i.closest('dialog')?.classList.add('oben'); i.focus(); i.select(); }); return h('div.col', h('div.row', { style: 'flex-wrap:nowrap' }, withMic(i, 'Tempo', (x) => String(spokenTempo(x).tempo?.v ?? /\d+/.exec(x)?.[0] ?? wordNumber(x.trim().toLowerCase()) ?? x)), name), h('div.temporegler', fein(-1, '−', 'Tempo 1 langsamer'), regler, fein(1, '+', 'Tempo 1 schneller')), beats ? h('div.schlag', h('div.small.mut', 'Ein Schlag ist'), seg(beats.list, mode, pick)) : null, err, h('div.act', h('button', { onclick: () => c(undefined) }, 'Abbrechen'), h('button.pri', { onclick: go }, 'Übernehmen')));
  });
}
/** o.tap: Antippen des Werts, z. B. für die Zahleneingabe */
export const slider = (label, val, on, o = {}) => { const out = h(o.tap ? 'button.zahl' : 'b', o.tap ? { title: 'Zahl eingeben', onclick: o.tap } : null, o.fmt ? o.fmt(val) : val); const i = h('input', { type: 'range', min: o.min ?? 0, max: o.max ?? 100, step: o.step || 1, value: val, 'aria-label': label, oninput: () => { fill(out, o.fmt ? o.fmt(+i.value) : i.value); on(+i.value); } }); const e = h('div', h('div.row.sp.small', h('span', label), out), i); e.set = (v) => { i.value = v; fill(out, o.fmt ? o.fmt(v) : v); }; return e; };
export const fileButton = (label, accept, on, { multiple = false, capture, cls = '', ic, open, title } = {}) => { const i = h('input', { type: 'file', accept, multiple, capture, hidden: true, onchange: () => { const f = [...i.files]; i.value = ''; open?.(false); if (f.length) on(f); }, oncancel: () => open?.(false) }); return h('span', i, h('button' + cls, { title, 'aria-label': title, onclick: () => { open?.(true); i.click(); } }, ic && icon(ic), label)); };
export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function download(blob, name) { const u = URL.createObjectURL(blob); const a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); }

/** Nur im Expertenmodus sichtbar; im einfachen Modus blendet CSS die Klasse .xp aus */
export const xp = (e) => { e?.classList?.add('xp'); return e; };
/** Einfacher Modus mit geführtem Üben; ein anderes Ziel als „Geführt“ zeigt die volle Bedienung, bis die App geschlossen wird */
export const isGuided = () => !isExpert() && sessionStorage.getItem('frei') !== '1'; export const setFree = (on) => (on ? sessionStorage.setItem('frei', '1') : sessionStorage.removeItem('frei'));
export const isExpert = () => !document.body.classList.contains('simple');
export function setExpert(on) { document.body.classList.toggle('simple', !on); dispatchEvent(new CustomEvent('modus', { detail: on })); }
/** Seitenkopf mit Bereichssymbol und Umschalter Einfach/Experte */
/** Seitenkopf: Menü ☰ in der Bereichsfarbe, Überschrift, Lautstärke, Bedienmodus */
export function head(title, ic) {
  void ic; const help = h('button.ghost.frage.ez', { 'aria-label': 'Hilfe zu dieser Seite', title: 'Hilfe', hidden: true, onclick: async () => (await import('./hilfe.js')).pageHelp(title) }, '?'); import('./hilfe.js').then((m) => { help.hidden = !m.hasHelp(title); });
  return h('div.head' + (/^(Übetool|Mehr)$/.test(title) ? '' : '.knapp'), menuButton('.chip'), h('h1', title), help, volumeButton(), modeSwitch());
}
export function modeSwitch() { const e = h('div.seg.mode', { role: 'group', 'aria-label': 'Bedienung' }); const draw = () => fill(e, ...[[false, 'Einfach'], [true, 'Experte']].map(([v, l]) => h('button' + (isExpert() === v ? '.on' : ''), { 'aria-pressed': String(isExpert() === v), onclick: async () => { const { saveSetting, setting } = await import('../store.js'); if (v && !isExpert() && await setting('expertefrage', false) && !(await (await import('./erwachsen.js')).frage('Der Expertenmodus zeigt alle Werkzeuge, auch zum Ändern und Löschen.'))) return; setExpert(v); await saveSetting('experte', v); } }, l))); draw(); const f = () => { if (!e.isConnected && e.was) { removeEventListener('modus', f); return; } e.was = true; draw(); }; addEventListener('modus', f); return e; }
/** Große Auswahlkachel mit Bild und Beschriftung */
export const tile = (label, pic, on, act, o = {}) => h('button.tile' + (on ? '.on' : ''), { 'aria-pressed': String(!!on), onclick: act, title: o.title || label }, pic, h('span', label));
export const group = (ic, title, ...kids) => h('section.card.group', h('h2', h('span.gi', icon(ic)), title), ...kids);
/** Mit zwei Fingern vergrößerte Seite wieder einpassen, sonst bleiben Kopfzeile und Leiste beim nächsten Bild angeschnitten */
export function unzoom() { if (!(globalThis.visualViewport?.scale > 1.01)) return; const m = document.querySelector('meta[name=viewport]'); const c = m.content; if (/maximum-scale/.test(c)) return; m.content = c + ', maximum-scale=1'; setTimeout(() => { m.content = c; }, 400); }
