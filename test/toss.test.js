import test from 'node:test';
import assert from 'node:assert/strict';
import { PAPERS, owned } from '../src/papers.js';
import { WALLS } from '../src/walls.js';
import { Game, TARGETS, flick } from '../src/toss-game.js';

const HAND = { x: 0, y: 1.1 };
function play(vy, { vx = 0, wind = 0, z = 3.2, x = 0, baskets = 0 } = {}) {
  let result = null;
  const g = new Game({ random: () => 0.5, emit: (e) => ['in', 'miss'].includes(e.type) && (result ??= e) });
  g.baskets = baskets;
  Object.assign(g.bin, { x, z });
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

// Throws with a power and aim, in a room with nothing found unless said.
function toss(power, aim, { found = [], paper = {}, vacuum = -5, warm = false, setup = () => {} } = {}) {
  const events = [];
  const g = new Game({ random: () => 0.5, found, emit: (e) => events.push(e) });
  if (warm) g.startWarmup();
  g.targets.find((t) => t.drift).x = vacuum;
  g.paper = paper;
  setup(g);
  assert.ok(g.throw(HAND, { vx: aim * power * g.comfort, vy: power * g.comfort }));
  for (let i = 0; i < 600 && g.ball; i++) g.update(1 / 60);
  assert.equal(g.ball, null, 'the round ends');
  return { g, end: events.find((e) => ['in', 'miss'].includes(e.type)) };
}
const everyThrow = function* () {
  for (let p = 0.6; p < 3.2; p += 0.1) for (let a = -1; a <= 1; a += 0.05) yield [p, a];
};
test('every hidden target can be found, and only the first hit is a find', () => {
  const left = new Map(TARGETS.map((t) => [t.id, null]));
  for (const [p, a] of everyThrow()) {
    const { end } = toss(p, a, { vacuum: -1 });
    if (end.id && !end.trick && !left.get(end.id)) left.set(end.id, [p, a, end]);
  }
  for (const [id, hit] of left) {
    assert.ok(hit, `${id} can be hit`);
    assert.ok(hit[2].isNew && hit[2].points === TARGETS.find((t) => t.id === id).points);
  }
  const { g, end } = toss(...left.get('boot').slice(0, 2), { found: ['boot'] });
  assert.ok(!end.isNew);
  assert.deepEqual(g.found, ['boot']);
});
test('throws near the bin, and warm-up throws, are never pulled to a hidden target', () => {
  for (const [p, a] of everyThrow()) {
    if (Math.abs(a) <= 0.3 && p < 1.5) assert.equal(toss(p, a).end.id, undefined, `${p} ${a}`);
  }
  for (const a of [-0.9, 0.9]) assert.equal(toss(1.2, a, { warm: true }).end.id, undefined);
});
test('leaning into the wind still aims at the bin', () => {
  const windy = (g) => Object.assign(g, { baskets: 30, wind: 5 });
  const hit = (a) => toss(1, a, { setup: windy }).end;
  let scored = 0;
  for (let a = -0.6; a < 0; a += 0.02) scored += hit(a).type === 'in' && !hit(a).id;
  assert.ok(scored >= 3);
});
test('balls play differently: wind, extra points and a bounce off the floor', () => {
  const drift = (paper) => {
    const g = new Game({ random: () => 0.5 });
    Object.assign(g, { wind: 4, paper });
    g.throw(HAND, { vx: 0, vy: g.comfort });
    for (let i = 0; i < 20; i++) g.update(1 / 60);
    return g.ball.x;
  };
  assert.ok(drift({ wind: 0.5 }) < drift({}) && drift({}) < drift({ wind: 1.6 }));
  const rattled = [...everyThrow()].map(([p, a]) => toss(p, a).end).find((e) => e.trick === 'rim' && !e.id && !e.centre);
  assert.equal(rattled.points, 2);
  assert.equal(toss(1, 0, { paper: { extra: 1 } }).g.score, toss(1, 0).g.score + 1);
  const hard = (g) => (g.baskets = 30);
  let bounced = 0;
  for (let p = 0.4; p < 1; p += 0.01) bounced += toss(p, 0, { setup: hard, paper: { bounce: true } }).end.type === 'in' && toss(p, 0, { setup: hard }).end.type === 'miss';
  assert.ok(bounced > 0);
});
test('each hidden target unlocks one ball, and finding all unlocks the last', () => {
  const has = (progress) => PAPERS.filter((p) => owned(p, progress, TARGETS)).map((p) => p.id);
  assert.deepEqual(has({ total: 0, found: [] }), ['notepad']);
  assert.equal(new Set(PAPERS.map((p) => p.id)).size, PAPERS.length);
  for (const t of TARGETS) assert.equal(has({ total: 0, found: [t.id] }).length, 2, t.id);
  assert.equal(has({ total: 90, found: TARGETS.map((t) => t.id) }).length, PAPERS.length);
  assert.deepEqual(WALLS.filter((w) => owned(w, { total: 30, found: [] }, TARGETS)).map((w) => w.id), ['sage', 'stripes', 'squares']);
});
