// Kleiner XML-Leser (ohne DTD/Entities außer den Standardzeichen), läuft in Browser und Node gleich.
const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const dec = (s) => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (a, e) => (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? a));
export class XNode {
  constructor(tag, attrs = {}) { this.tag = tag; this.attrs = attrs; this.children = []; this.text = ''; this.comments = []; }
  get(tag) { return this.children.find((c) => c.tag === tag); }
  all(tag) { return this.children.filter((c) => c.tag === tag); }
  val(tag) { return this.get(tag)?.text.trim(); }
  num(tag) { const v = this.val(tag); return v === undefined || v === '' ? undefined : +v; }
  path(...t) { let n = this; for (const x of t) n = n?.get(x); return n; }
}
export function parseXml(src) {
  const re = /<!--([\s\S]*?)-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[?!][^>]*(?:\[[\s\S]*?\]\s*)?>|<\/([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  const root = new XNode('#root'); const st = [root]; let m;
  while ((m = re.exec(src))) {
    const top = st[st.length - 1];
    if (m[1] !== undefined) top.comments.push(m[1].trim());
    else if (m[2] !== undefined) top.text += m[2];
    else if (m[3]) { if (st.length > 1) st.pop(); } else if (m[4]) {
      const a = {}; for (const x of m[5].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) a[x[1]] = dec(x[2] ?? x[3]);
      const n = new XNode(m[4], a); top.children.push(n); if (!m[6]) st.push(n);
    } else if (m[7]) top.text += dec(m[7]);
  }
  return root.children[0];
}
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
