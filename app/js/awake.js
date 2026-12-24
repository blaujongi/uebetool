// Lange Arbeit im Hintergrund: Bildschirm anlassen und Android zeigen, dass die App noch beschäftigt ist
/** Fast unhörbare Tonspur (kleinste Stufe): Apps mit laufender Tonspur hält Android im Hintergrund eher am Leben */
function hum() { const n = 8000 * 10; const b = new DataView(new ArrayBuffer(44 + n * 2)); const s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); s(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 16000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, n * 2, true); for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, i % 40 < 20 ? 2 : -2, true); return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); }
/** Beginnt sofort; say(text) aktualisiert die Meldung in der Benachrichtigungsleiste, stop() beendet alles */
export function stayAwake(title) {
  let on = true; let lock = null; const url = hum(); const a = new Audio(url); a.loop = true; a.play().catch(() => {});
  const light = async () => { if (!on || document.hidden) return; try { lock = await navigator.wakeLock?.request('screen'); if (!on) lock?.release(); } catch { /* freiwillig */ } if (a.paused) a.play().catch(() => {}); }; light(); document.addEventListener('visibilitychange', light);
  const say = (artist) => { try { if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title, artist, album: 'Übetool' }); } catch { /* freiwillig */ } }; say('');
  return { say, stop() { if (!on) return; on = false; document.removeEventListener('visibilitychange', light); lock?.release().catch(() => {}); a.pause(); a.removeAttribute('src'); URL.revokeObjectURL(url); try { if (navigator.mediaSession) navigator.mediaSession.metadata = null; } catch { /* freiwillig */ } } };
}
