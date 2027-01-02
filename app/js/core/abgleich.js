// Abgleich zweier Geräte: zwei Stände zusammenführen, ohne dass etwas verloren geht. Nur Rechnen.
// „Vorfahr“ = letzter Stand, den beide Geräte kannten. Er zeigt, wer etwas geändert oder gelöscht hat.
const J = (x) => JSON.stringify(x); export const same = (a, b) => J(a) === J(b);
const keyed = (l) => Array.isArray(l) && l.length > 0 && l.every((x) => x && typeof x === 'object' && (x.id ?? x.name) !== undefined); const keyOf = (x) => x.id ?? x.name; const plain = (x) => x && typeof x === 'object' && !Array.isArray(x);
/**
 * Drei Stände: Vorfahr b, hier h, dort t. Nur eine Seite geändert: diese gilt. Beide geändert: Einträge und Felder einzeln,
 * bei demselben Feld entscheidet mine (auf beiden Geräten gleich berechnet, damit beide denselben Stand bekommen).
 */
export function merge3(b, h, t, mine = true) {
  if (same(h, t)) return h; if (b !== undefined) { if (same(h, b)) return t; if (same(t, b)) return h; }
  if (h === undefined) return t; if (t === undefined) return h; // geändert schlägt gelöscht
  if ((keyed(h) || (Array.isArray(h) && !h.length)) && (keyed(t) || (Array.isArray(t) && !t.length))) {
    const B = new Map((keyed(b) ? b : []).map((x) => [keyOf(x), x])); const T = new Map(t.map((x) => [keyOf(x), x])); const H = new Map(h.map((x) => [keyOf(x), x])); const [first, second] = mine ? [H, T] : [T, H];
    return [...new Set([...first.keys(), ...second.keys()])].map((k) => merge3(B.get(k), H.get(k), T.get(k), mine)).filter((x) => x !== undefined);
  }
  if (plain(h) && plain(t)) { const out = {}; const [first, second] = mine ? [h, t] : [t, h]; for (const k of new Set([...Object.keys(first), ...Object.keys(second)])) { const v = merge3(plain(b) ? b[k] : undefined, h[k], t[k], mine); if (v !== undefined) out[k] = v; } return out; }
  return mine ? h : t;
}
/** Was abgeglichen wird. Nur gerätebezogene Einstellungen (Verzögerung, Lautstärke, Ansicht) bleiben außen vor. */
export const PARTS = { noten: 'Stücke, Abschnitte und Übungen', plan: 'Übeplan, Übetagebuch und Fortschritt', geraete: 'Instrumente, Klangvergleiche und Metronome' };
export const partOf = (id) => (id === 'uebungen' || id === 'aufraeumenOk' ? 'noten' : /^plan(Session)?:|^zeit:|^planKategorien$|^belohnung$/.test(id) ? 'plan' : /^klang:|^griffbild:|^bausteine$|^takte$|^metronomListe$/.test(id) ? 'geraete' : '');
export const LISTS = { folders: 'noten', programs: 'noten', profiles: 'geraete', settings: '' };
/** Kurzfassung eines Stands: genug, um beim nächsten Mal Änderungen und Gelöschtes zu erkennen */
export const digest = (s) => ({ at: s.at, was: s.was, pieces: Object.fromEntries((s.pieces || []).map((p) => [p.id, p.updated])), sessions: (s.sessions || []).map((x) => x.id), folders: s.folders || [], programs: s.programs || [], profiles: s.profiles || [], settings: s.settings || {} });
/** Neue Kurzfassung, nicht abgeglichene Teile bleiben auf dem alten Stand */
export function keepParts(old, d) { if (!old) return d; const has = (p) => d.was.includes(p); const o = { ...d, was: [...new Set([...old.was, ...d.was])] }; if (!has('noten')) for (const k of ['pieces', 'folders', 'programs']) o[k] = old[k]; if (!has('plan')) o.sessions = old.sessions; if (!has('geraete')) o.profiles = old.profiles; o.settings = { ...Object.fromEntries(Object.entries(old.settings).filter(([k]) => !has(partOf(k)))), ...d.settings }; return o; }

const byId = (a = [], b = []) => { const m = new Map(a.map((x) => [x.id, x])); for (const x of b) if (!m.has(x.id)) m.set(x.id, x); return [...m.values()]; }; const sheet = (p) => !!p.ue?.gen; const music = (p) => { const { id: _, ...s } = p.score; return J([s, p.pages]); };
/** Dieselben Noten, auf beiden Geräten benutzt: Anmerkungen, Abschnitte und Aufnahmen vereinen. n: neuere, o: ältere Fassung */
const join = (n, o) => ({ ...n, sections: byId(n.sections, o.sections), recs: byId(n.recs, o.recs), ink: { ...n.ink, score: byId(n.ink?.score, o.ink?.score), pages: Object.fromEntries([...new Set([...Object.keys(n.ink?.pages || {}), ...Object.keys(o.ink?.pages || {})])].map((k) => [k, byId(n.ink?.pages?.[k], o.ink?.pages?.[k])])) }, updated: n.updated + 1 });
/**
 * h, t: Stände { id, name, at, was, pieces, sessions, folders, programs, profiles, settings }; anc: Kurzfassungen (0 bis 2)
 * → { put: { pieces, sessions, folders, programs, profiles }, del, settings, gone, count }. gone: dort gelöschte Stücke, erst nach Rückfrage löschen
 */
export function plan(h, t, anc = []) {
  const was = h.was.filter((x) => t.was.includes(x)); const mine = h.id < t.id; const A = anc.filter(Boolean).sort((a, b) => b.at - a.at); const near = A[0]; const out = { put: { pieces: [], sessions: [], folders: [], programs: [], profiles: [] }, del: { sessions: [], folders: [], programs: [], profiles: [], settings: [] }, settings: {}, gone: [], von: {}, count: { neu: 0, geaendert: 0, vereint: 0, doppelt: 0, sitzungen: 0, sonst: 0 }, was };
  if (was.includes('noten')) {
    const H = new Map(h.pieces.map((p) => [p.id, p])); const T = new Map(t.pieces.map((p) => [p.id, p])); const known = (id) => A.map((a) => a.pieces[id]).filter((x) => x !== undefined); const take = (p, old) => out.put.pieces.push(old?.view ? { ...p, view: old.view } : p);
    for (const [id, q] of T) {
      const p = H.get(id); const k = known(id); const there = !k.includes(q.updated); if (!p) { if (!k.length || there) { take(q); out.von[id] = { id: t.id, name: t.name }; out.count.neu++; } continue; } if (p.updated === q.updated) continue; const here = !k.includes(p.updated); if (here && !there) continue; if (there && !here) { take(q, p); out.count.geaendert++; continue; }
      const mineNew = p.updated > q.updated; const [n, o, on] = mineNew ? [p, q, t] : [q, p, h]; if (!here && !there) { if (!mineNew) { take(q, p); out.count.geaendert++; } continue; }
      if (sheet(p) || music(p) === music(q)) { take(join(n, o), p); out.count.vereint++; continue; }
      const c = structuredClone(o); c.id = `${id}-${o.updated.toString(36)}`; c.score.title = `${o.score.title || 'Ohne Titel'} (Stand ${on.name})`; c.copyOf = o.title; c.title = `${o.title} (Stand ${on.name})`; if (!H.has(c.id)) out.put.pieces.push(c); const nn = mineNew ? h : t; out.von[c.id] = { id: on.id, name: on.name }; out.von[id] = { id: nn.id, name: nn.name }; if (!mineNew) take(q, p); out.count.doppelt++;
    }
    for (const [id, p] of H) if (!T.has(id) && known(id).includes(p.updated)) out.gone.push({ id, title: p.title, sheet: sheet(p) });
  }
  if (was.includes('plan')) { const seen = new Set(near?.sessions || []); const H = new Set(h.sessions.map((x) => x.id)); const T = new Set(t.sessions.map((x) => x.id)); for (const s of t.sessions) if (!H.has(s.id) && !seen.has(s.id)) { out.put.sessions.push(s); out.count.sitzungen++; } for (const s of h.sessions) if (!T.has(s.id) && seen.has(s.id)) out.del.sessions.push(s.id); }
  for (const k of ['folders', 'programs', 'profiles']) if (was.includes(LISTS[k])) { const M = new Map(merge3(near?.[k], h[k], t[k], mine).map((x) => [x.id, x])); for (const x of h[k]) if (!M.has(x.id)) out.del[k].push(x.id); else if (!same(M.get(x.id), x)) out.put[k].push(M.get(x.id)); for (const x of M.values()) if (!h[k].some((y) => y.id === x.id)) out.put[k].push(x); out.count.sonst += out.put[k].length + out.del[k].length; }
  const pickS = (s) => Object.fromEntries(Object.entries(s || {}).filter(([k]) => was.includes(partOf(k)))); const hs = pickS(h.settings); const M = merge3(pickS(near?.settings), hs, pickS(t.settings), mine); for (const [k, v] of Object.entries(M)) if (!same(v, hs[k])) out.settings[k] = v; for (const k of Object.keys(hs)) if (!(k in M)) out.del.settings.push(k); out.count.sonst += Object.keys(out.settings).length + out.del.settings.length;
  return out;
}

/* ---------- Kurzer Code für die direkte Verbindung ---------- */
const hex = (s) => s.replace(/:/g, '').toLowerCase();
/** Aus der Beschreibung der Verbindung nur das Nötige: Kennung, Schlüssel, Fingerabdruck, Adressen im eigenen Netz */
/** Adressen im Heimnetz zuerst: Bei Handys stehen sonst Mobilfunk oder VPN vorn, und die WLAN-Adresse fällt aus dem Code */
const rank = (ip) => (/^192\.168\./.test(ip) ? 0 : /^(10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) ? 1 : /\.local$/.test(ip) ? 2 : /:/.test(ip) ? 3 : 4);
/** zu: { an, name, os } – Kennung der Einladung, auf die geantwortet wird, Name und Android-Fassung dieses Geräts */
export function packSdp(kind, sdp, zu) {
  const g = (r) => r.exec(sdp)?.[1] || ''; const all = [...sdp.matchAll(/^a=candidate:\S+ 1 udp \S+ (\S+) (\d+) typ host(.*)/gim)].map((m) => ({ ip: m[1], port: m[2], cost: +(/network-cost (\d+)/.exec(m[3])?.[1] || 0) })).filter((x) => !/^(127\.|::1|\[?fe80)/i.test(x.ip));
  // Mobilfunk (Kosten ab 240) hilft im WLAN nie
  const near = all.filter((x) => x.cost < 240); const c = (near.length ? near : all).sort((a, b) => rank(a.ip) - rank(b.ip) || a.cost - b.cost).map((x) => `${x.ip.replace(/\.local$/, '~')}*${x.port}`);
  return [kind, g(/a=ice-ufrag:(\S+)/), g(/a=ice-pwd:(\S+)/), hex(g(/a=fingerprint:sha-256 (\S+)/i)), [...new Set(c)].slice(0, 5).join('!'), ...(zu ? [`${zu.an || ''}!${String(zu.name || '').replace(/!/g, '').slice(0, 20)}!${zu.os || ''}`] : [])].map(encodeURIComponent).join('_u_');
}
export function unpackSdp(code) {
  const l = String(code).trim().replace(/^.*#\/abgleich\//s, '').split('_u_').map((x) => { try { return decodeURIComponent(x); } catch { return ''; } }); const [kind, ufrag, pwd, fp, cand, zu = ''] = l; const okc = (x) => /^[\w.:~-]+\*\d+$/.test(x); if (l.length < 5 || l.length > 6 || !/^[ab]$/.test(kind) || !/^[\w+/]{4,64}$/.test(ufrag) || !/^[\w+/]{20,128}$/.test(pwd) || !/^[0-9a-f]{64}$/.test(fp) || !cand || !cand.split('!').every(okc)) return null;
  const lines = ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...cand.split('!').map((x, i) => { const [ip, port] = x.split('*'); return `a=candidate:${i + 1} 1 udp ${2122260223 - i} ${ip.replace(/~$/, '.local')} ${port} typ host`; }), `a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, `a=fingerprint:sha-256 ${fp.match(/../g).join(':').toUpperCase()}`, `a=setup:${kind === 'a' ? 'actpass' : 'active'}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144'];
  return { type: kind === 'a' ? 'offer' : 'answer', sdp: lines.join('\r\n') + '\r\n', id: ufrag, ips: cand.split('!').map((x) => x.split('*')[0]), an: zu.split('!')[0], name: (zu.split('!')[1] || '').slice(0, 20), os: +zu.split('!')[2] || 0, lang: l.length === 6 };
}
/** Liegen zwei Geräte im selben Netz? null: nicht zu erkennen. Nur ein Hinweis für die Fehlermeldung, versucht wird es immer. */
export function sameNet(a, b) {
  const net = (ip) => (/~$/.test(ip) ? null : /^\d+(\.\d+){3}$/.test(ip) ? ip.split('.').slice(0, 3).join('.') : ip.includes('::') && ip.split('::')[0].split(':').length < 4 ? null : ip.toLowerCase().split(':').slice(0, 4).join(':')); const A = a.map(net); const B = b.map(net);
  if (A.some((x) => x && B.includes(x))) return true; return A.includes(null) || B.includes(null) || !A.length || !B.length ? null : false;
}

/* ---------- Was ist seit dem letzten Abgleich nur hier? ---------- */
/** Nur das Geplante zählt: Häkchen und geübte Zeit ändern sich beim Üben ständig */
const planned = (l) => J((Array.isArray(l) ? l : []).map((x) => [x.id, x.text, x.min, x.piece, x.sec]));
/** stand: Kurzfassung des anderen Geräts, ruhe: schon ignorierte Änderungen { id: Kennzeichen }, heute: JJJJ-MM-TT → [{ id, title, sig }] */
export function pending(pieces, settings, stand, ruhe = {}, heute = '') {
  const S = stand?.pieces || {}; const out = pieces.filter((p) => !sheet(p) && S[p.id] !== p.updated).map((p) => ({ id: p.id, title: p.title, sig: p.updated, at: p.updated })).sort((a, b) => b.at - a.at);
  const P = Object.entries(settings).filter(([k, v]) => k.startsWith('plan:') && k.slice(5) >= heute && planned(v) !== planned(stand?.settings?.[k])).map(([k, v]) => k + planned(v)).sort(); if (stand && P.length) out.push({ id: 'plan', title: 'Übeplan', sig: P.join() }); return out.filter((x) => ruhe[x.id] !== x.sig).map(({ at: _, ...x }) => x);
}
