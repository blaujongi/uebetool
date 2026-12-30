import test from 'node:test'; import assert from 'node:assert/strict'; import { ReadClock, share, span, rest } from '../../app/js/lesezeit.js';
test('Pausen im Hintergrund zählen nicht als Lesezeit und verfälschen die Restdauer nicht', () => {
  const c = new ReadClock(0); let t = 0; const go = (sec, front = true) => { for (let i = 0; i < sec; i++) c.tick((t += 1000), front); }; c.step(0.02);
  go(60); c.step(0.5); assert.equal(Math.round(c.read), 60); go(1, false); go(3600, false); go(1); assert.ok(c.away > 3599); go(59); c.step(1); assert.ok(Math.abs(c.left(3) - 240) < 15, String(c.left(3)));
  c.tick((t += 900000), true); assert.ok(c.read < 125, 'eine lange Lücke heißt: Gerät hat geschlafen');
});
test('Gemerkte Seiten ergeben keine zu kurze Schätzung', () => { const c = new ReadClock(0); c.step(2); assert.equal(c.left(14), null); let t = 0; for (let i = 0; i < 100; i++) c.tick((t += 1000), true); c.step(2.5); assert.equal(Math.round(c.left(14)), 2300); });
test('Anzeige', () => { assert.equal(span(17345), '4 h 49 min'); assert.equal(rest(null), ''); assert.equal(rest(2300), 'Noch etwa 30 bis 50 min.'); assert.ok(share({ stage: 'staff', staffs: 6, want: 12 }) > 0.6); assert.ok(share({ stage: 'staff', staffs: 40, want: 12 }) < 1); });
import { Stall } from '../../app/js/lesezeit.js';
test('Stillstand nach dunklem Bildschirm wird auch über mehrere kurze Besuche erkannt', () => {
  let t = 0; const g = new Stall(0); const go = (sec, front) => { for (let i = 0; i < sec; i += 5) g.tick((t += 5000), front); }; for (let i = 0; i < 6; i++) { go(20, true); g.beat(t, true); } assert.equal(g.longest, 20);
  go(70, true); assert.ok(!g.stuck, 'ein langsamer Schritt ist noch kein Stillstand'); g.beat(t, true); g.longest = 20;
  g.tick((t += 1000), false); t += 3600e3; g.tick(t, true); assert.ok(!g.stuck, 'die Pause selbst zählt nicht'); go(40, true); g.tick((t += 1000), false); t += 600e3; g.tick(t, true); assert.ok(!g.stuck); go(25, true); assert.ok(g.stuck, 'zwei Besuche zusammen');
});
test('Am Anfang (Laden) lange Geduld', () => { const g = new Stall(0); for (let t = 5; t < 230; t += 5) g.tick(t * 1000, true); assert.ok(!g.stuck); });
