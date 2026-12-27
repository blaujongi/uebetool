// „Heute 10 Minuten“: ein Stück oder Übeabschnitt mit einem Tipp in den heutigen Übeplan
import { toast, undoToast } from './dom.js'; import { all, del, setting, saveSetting } from '../store.js'; import { uid } from '../core/model.js'; import { rangeName, baseName } from '../core/naming.js'; import { CATS, dayKey } from '../core/plan.js';
const MIN = 10;
export async function planToday(piece, sec = '') {
  const key = 'plan:' + dayKey(); const list = await setting(key, []); const s = piece.sections.find((x) => x.id && x.id === sec); const text = s ? `${baseName(piece.score)}, ${rangeName(piece.score, s.from, s.to)}` : piece.title;
  if (list.some((x) => x.piece === piece.id && (x.sec || '') === (s?.id || '') && !x.done)) return toast(`Steht heute schon im Übeplan: ${text}`);
  // Kategorie wie zuletzt bei diesem Stück, sonst Solostücke
  const cats = await setting('planKategorien', CATS); const old = (await all('settings')).filter((x) => x.id.startsWith('plan:')).sort((a, b) => b.id.localeCompare(a.id)).flatMap((x) => x.v).find((x) => x.piece === piece.id && cats.some((c) => c.id === x.cat));
  const insts = [...new Set(piece.score.parts.map((p) => p.inst).filter(Boolean))]; const inst = old?.inst || (insts.length === 1 ? insts[0] : ''); const e = { id: uid('pl'), cat: old?.cat || (cats.find((c) => c.id === 'solo') || cats[0]).id, text, min: MIN, piece: piece.id, ...(s ? { sec: s.id } : {}), ...(inst ? { inst } : {}) };
  await saveSetting(key, [...list, e]);
  undoToast(`Heute im Übeplan, ${MIN} Minuten: ${text}`, async () => { const l = (await setting(key, [])).filter((x) => x.id !== e.id); if (l.length) await saveSetting(key, l); else await del('settings', key); }, 6000);
}
