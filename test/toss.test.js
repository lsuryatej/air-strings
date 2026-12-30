import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, flick } from '../src/toss-game.js';

const HAND = { x: 0, y: 1.1 };
function play(vy, { vx = 0, wind = 0, z = 3.2, x = 0, baskets = 0 } = {}) {
  let result = null;
  const g = new Game({ random: () => 0.5, emit: (e) => ['in', 'miss'].includes(e.type) && (result ??= e) });
  g.baskets = baskets;
  g.bin = { x, z };
  g.wind = wind;
  if (!g.throw(HAND, { vx, vy })) return 'weak';
  for (let i = 0; i < 600 && g.ball; i++) g.update(1 / 60);
  assert.equal(g.ball, null, 'the round ends');
  return result.type === 'in' ? 'in' : result.why;
}
// Share of flick speeds that score.
const window = (o) => { let n = 0; for (let v = 0.4; v < 4; v += 0.05) n += play(v, o) === 'in'; return n; };

test('a fair flick scores, weak ones do not throw, wild ones miss', () => {
  assert.equal(play(1.75), 'in');
  assert.equal(play(0.1), 'weak');
  assert.equal(play(4.5), 'Too hard');
});
test('near and far bins can be hit, even with the least help', () => {
  for (const z of [2.1, 3.2, 4.9]) assert.ok(window({ z, baskets: 40 }) >= 3, `z ${z}`);
});
test('strong wind needs correcting, and can be corrected', () => {
  const o = { z: 4.4, baskets: 30, wind: 5 };
  let best = 0;
  for (let vx = -3; vx <= 0; vx += 0.1) best = Math.max(best, window({ ...o, vx }));
  assert.ok(best > window(o));
});
test('a run ends after three misses and two in a row bring an easy throw', () => {
  const seen = [];
  const g = new Game({ random: () => 0.9, emit: (e) => seen.push(e.type) });
  g.baskets = 20;
  g.setUp();
  assert.ok(g.wind > 0 && g.bin.z > 3.2);
  for (let i = 1; i <= 3; i++) {
    assert.ok(g.throw(HAND, { vx: 9, vy: 9 }));
    while (g.ball) g.update(1 / 60);
    if (i === 2) assert.deepEqual([g.wind, g.bin.x, g.bin.z], [0, 0, 3.2]);
  }
  assert.ok(g.over && seen.includes('over'));
  assert.equal(g.throw(HAND, { vx: 0, vy: 2 }), false);
  g.newRun();
  assert.ok(g.throw(HAND, { vx: 0, vy: 2 }));
});
test('flick finds the fastest upward move before release', () => {
  const h = [0.5, 0.5, 0.48, 0.42, 0.36, 0.35].map((y, i) => ({ t: i * 33, x: 0.5, y }));
  assert.ok(Math.abs(flick(h, 165).vy - 0.06 / 0.033) < 0.01);
  assert.equal(flick(h, 900).vy, 0);
});
test('warm-up learns which way a player points when aiming straight', () => {
  const g = new Game({ random: () => 0.5, typical: 0.25 });
  g.startWarmup();
  for (const aim of [0.2, 0.3, 0.9]) {
    assert.ok(g.throw(HAND, { vx: 0.25 * aim, vy: 0.25 }));
    while (g.ball) g.update(1 / 60);
  }
  assert.ok(Math.abs(g.lean - 0.3) < 1e-9);
  g.throw(HAND, { vx: 0.25 * 0.3, vy: 0.25 });
  assert.ok(Math.abs(g.ball.vx) < 1e-9);
});
test('warm-up learns strength, so gentle and strong throwers play alike', () => {
  for (const natural of [0.8, 1.75, 4]) {
    const seen = [];
    const g = new Game({ random: () => 0.5, emit: (e) => seen.push(e.type) });
    g.startWarmup();
    for (const k of [1.1, 0.9, 1]) {
      assert.ok(g.throw(HAND, { vx: 0, vy: natural * k }));
      while (g.ball) g.update(1 / 60);
    }
    assert.ok(seen.includes('calibrated'));
    assert.ok(Math.abs(g.comfort - natural) < 1e-9);
    assert.equal(g.score, 0);
    for (let i = 1; i <= 2; i++) {
      g.throw(HAND, { vx: 0, vy: natural });
      while (g.ball) g.update(1 / 60);
      assert.equal(g.baskets, i, 'the first real throws suit a natural flick');
    }
  }
});
