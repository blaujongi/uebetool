// Mischpult für mehrstimmige Sätze: eigene Stimme wählen, hervorheben, allein hören oder weglassen; Regler je Stimme
import { h, fill, icon, slider, select, xp, group } from './dom.js'; import { FOCUS } from '../core/choir.js';
/** o: {lines, mix, sounds:[[id,name]], sound:(line)=>id, onlevel, onchange(kind)}. mix: {me, how, ch:{id:{vol,mute,sound,oct}}} */
export function mixer(o) {
  const { lines, mix } = o; const ch = (id) => (mix.ch[id] ||= {}); const box = h('div.mixer');
  const draw = () => {
    const strip = (l) => { const c = ch(l.id); const off = c.mute || (mix.how === 'nur' && mix.me !== l.id) || (mix.how === 'ohne' && mix.me === l.id); const b = h('button.ghost.spk' + (c.mute ? '.off' : ''), { 'aria-label': `${l.name} ${c.mute ? 'wieder einschalten' : 'stumm schalten'}`, 'aria-pressed': String(!!c.mute), onclick: () => { c.mute = !c.mute; o.onlevel(); draw(); } }, icon(c.mute ? 'mute' : 'sound'));
      return h('div.strip.k-' + l.kind + (off ? '.out' : '') + (l.id === mix.me ? '.me' : ''), h('div.vol', b, slider(l.name, c.vol ?? 90, (v) => { c.vol = v; if (v && c.mute) { c.mute = false; draw(); } o.onlevel(); }, { step: 5, fmt: (v) => v + ' %' })), xp(h('div.row', select('Klang', o.sounds, o.sound(l), (v) => { c.sound = v; o.onchange('klang'); }), select('Tonhöhe', [[0, 'wie notiert'], [-1, 'Oktave tiefer'], [1, 'Oktave höher']], c.oct ?? l.oct ?? 0, (v) => { c.oct = +v; o.onchange('ton'); })))); };
    fill(box, h('div.small.mut', 'Meine Stimme'), h('div.chips', lines.map((l) => h('button.tog.k-' + l.kind + (l.id === mix.me ? '.on' : ''), { 'aria-pressed': String(l.id === mix.me), onclick: () => { mix.me = l.id; if (mix.how === 'gleich') mix.how = 'vor'; o.onlevel(); o.onchange('ich'); draw(); } }, l.name))),
      h('div.chips.how', Object.entries(FOCUS).map(([k, t]) => h('button.tog' + (k === mix.how ? '.on' : ''), { 'aria-pressed': String(k === mix.how), onclick: () => { mix.how = k; o.onlevel(); draw(); } }, t))), h('div.strips', lines.map(strip)));
  }; draw(); return group('tune', 'Mischpult', box);
}
