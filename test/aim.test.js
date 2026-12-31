import test from 'node:test';
import assert from 'node:assert/strict';
import { READERS, SPOTS, WARMUPS, compare, fit, landing, plan, verdict } from '../src/aim-plan.js';
import { AIM, COMFORT, GRIP, Game } from '../src/toss-game.js';
import { Grip } from '../src/grip.js';
import { ROOMS } from '../src/rooms.js';
import { dice, sweetSpot, toss } from '../tools/targets.js';

test('every round has all nine places, and the two ways take turns fairly', () => {
  for (const seed of [1, 2, 3, 4]) {
    const rounds = plan(dice(seed).random);
    assert.equal(rounds.map((r) => r.reader[0]).join(''), rounds[0].reader === 'thumb' ? 'twwt' : 'wttw');
    for (const r of rounds) assert.deepEqual(new Set(r.spots), new Set(SPOTS));
  }
});

const START = { x: 0, y: 1.1 };
const style = { comfort: COMFORT.hand, lean: 0 };
// The flick that lands in the middle of a place without any help.
function ideal(spot) {
  let best = { off: 9 };
  for (let k = 0.4; k < 3; k *= 1.03) {
    for (let aim = -2; aim <= 2; aim += 0.05) {
      const move = { speed: COMFORT.hand * k, aim };
      const l = landing(move, START, spot, style, 0);
      const off = Math.hypot(l.x ?? 9, l.z ?? 9);
      if (off < best.off) best = { off, move };
    }
  }
  return best;
}
const perfect = SPOTS.map((spot) => ({ spot, ...ideal(spot) }));
test('every place can be hit by hand alone, and help brings a poor throw nearer', () => {
  for (const { spot, off, move } of perfect) {
    assert.ok(off < 0.12, `${spot.name}: ${off}`);
    const poor = { speed: move.speed * 1.15, aim: move.aim + 0.3 };
    const far = (help) => ((l) => Math.hypot(l.x, l.z))(landing(poor, START, spot, style, help));
    assert.ok(far(0.6) < far(0), spot.name);
  }
});
test('the steadier way of reading wins, and equal ones are too close to call', () => {
  const { gauss } = dice(5);
  const noisy = (m, k) => ({ speed: m.speed * Math.exp(gauss() * 0.3 * k), aim: m.aim + gauss() * 0.4 * k });
  const session = (thumb, whole) => {
    const make = (m) => ({ ...noisy(m, thumb), whole: noisy(m, whole) });
    return {
      warmups: Array.from({ length: WARMUPS }, () => make({ speed: COMFORT.hand, aim: 0 })),
      throws: [0, 1, 2, 3].flatMap(() => perfect.map(({ spot, move }) => ({ spot, start: START, move: make(move) }))),
    };
  };
  const clear = session(1, 0.2);
  const scores = compare(clear);
  assert.ok(scores.whole.off < scores.thumb.off && scores.whole.in > scores.thumb.in);
  assert.ok(verdict(clear).sure && verdict(clear).better > verdict(clear).worse);
  let sure = 0;
  for (let i = 0; i < 60; i++) sure += verdict(session(0.6, 0.6)).sure;
  assert.ok(sure <= 6, `${sure} of 60 equal sessions called`);
});
test('both ways of reading a recorded-looking throw agree on strength and side', () => {
  const pose = (x, y, open) => {
    const p = Array.from({ length: 21 }, () => ({ x, y }));
    p[0] = { x, y: y + 0.12 };
    for (const [i, base] of [5, 9, 13, 17].entries()) p[base] = { x: x + (i - 1.5) * 0.02, y };
    p[4] = { x: x - 0.03, y: y - 0.08 };
    p[8] = { x: p[4].x + (open ? 0.12 : 0.01), y: p[4].y };
    return p;
  };
  const throwIt = (speed, side) => {
    let got;
    const grip = new Grip({ onRelease: (m) => (got = m) });
    for (let i = 0; i < 14; i++) {
      const d = Math.max(0, i - 5) * 0.033 * speed;
      grip.update([pose(0.5 + d * side, 0.6 - d, i > 10)], i * 33);
    }
    return got;
  };
  for (const id of Object.keys(READERS)) {
    const of = (m) => READERS[id].of(m);
    const [soft, hard, left, right] = [throwIt(0.4, 0), throwIt(1.2, 0), throwIt(0.8, -0.6), throwIt(0.8, 0.6)].map(of);
    assert.ok(hard.speed > 2 * soft.speed, id);
    assert.ok(left.aim < -0.2 && right.aim > 0.2 && Math.abs(soft.aim) < 0.05, id);
  }
  assert.ok(Math.abs(fit([throwIt(0.8, 0)], 'whole').comfort / fit([throwIt(0.8, 0)], 'thumb').comfort - 1) < 0.1);
  assert.ok(AIM > 0);
});
test('by hand, soft and hard throws land nearer the usual spot than with the mouse', () => {
  const speed = (grip, k) => {
    const g = new Game({ random: () => 0.5, typical: COMFORT.hand, grip });
    Object.assign(g, { help: 0, targets: [] });
    g.throw(START, { vx: 0, vy: COMFORT.hand * k });
    return g.ball.vz;
  };
  const usual = speed(GRIP.hand, 1);
  assert.equal(usual, speed(GRIP.mouse, 1));
  for (const k of [0.6, 1.6]) assert.ok(Math.abs(speed(GRIP.hand, k) - usual) < 0.8 * Math.abs(speed(GRIP.mouse, k) - usual));
});
test('hidden targets take the same throw by hand and by mouse', () => {
  for (const { id } of ROOMS[0].targets) {
    const spot = sweetSpot(ROOMS[0], id);
    const hits = Object.values(GRIP).map((grip) => toss(ROOMS[0], spot.power, spot.move, { roamer: -1.5, grip }).in);
    assert.equal(hits[0], hits[1], id);
  }
});
