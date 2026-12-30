import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, median } from '../src/flick-report.js';
import { Grip } from '../src/grip.js';
import { DRILLS, at, duration } from '../src/drills.js';

const TOTAL = DRILLS.reduce((n, d) => n + duration(d), 0);
const STRENGTH = { soft: 1, hard: 3.2 };
const AIM = { left: -0.4, right: 0.4 };

// A hand that follows every prompt, at 30 frames a second.
function pose(x, y, { gap = 1 } = {}) {
  const p = Array.from({ length: 21 }, () => ({ x, y }));
  p[0] = { x, y: y + 0.12 };
  for (const [i, base] of [5, 9, 13, 17].entries()) {
    const fx = x + (i - 1.5) * 0.02;
    p[base] = { x: fx, y };
    p[base + 3] = { x: fx, y: y - 0.08 };
  }
  p[4] = { x: x - 0.03, y: y - 0.08 };
  p[8] = { x: p[4].x + 0.12 * gap, y: p[4].y }; // the finger opens, not the thumb
  return p.map((q) => [q.x, q.y]);
}
const shut = { gap: 0.1 };
function perfectSession() {
  const frames = [];
  for (let t = 0; t < TOTAL; t += 33) {
    const { drill, rep = -1, phase, progress = 0 } = at(t);
    let hand = pose(0.5, 0.4);
    if (phase === 'grab' || phase === 'close') hand = pose(0.5, 0.4, progress > 0.3 ? shut : {});
    if (phase === 'throw') {
      const ms = progress * 1300;
      const d = (Math.min(Math.max(ms - 250, 0), 130) / 1000) * (STRENGTH[drill.id] ?? 1.8);
      hand = pose(0.5 + d * (AIM[drill.id] ?? 0), 0.4 - d, ms < 350 ? shut : {});
    }
    frames.push({ t, drill: drill.id, rep, phase, hands: [hand] });
  }
  return { frames };
}

test('the timeline covers every drill in about 2 minutes', () => {
  assert.ok(TOTAL < 130000, `${TOTAL}`);
  assert.deepEqual([...new Set(perfectSession().frames.map((f) => f.drill))], DRILLS.map((d) => d.id));
  assert.equal(at(TOTAL + 1), null);
});

test('analysis catches every move and tells soft from hard and left from right', () => {
  const { drills, fps, strays } = analyse(perfectSession());
  assert.equal(strays, 0, 'pinching without a throw is not a throw');
  assert.ok(Math.abs(fps - 30.3) < 0.5);
  for (const [id, d] of Object.entries(drills)) assert.deepEqual([d.caught, d.extra], [d.reps, 0], id);
  const [soft, natural, hard] = ['soft', 'natural', 'hard'].map((id) => median(drills[id].speeds));
  assert.ok(soft < natural && natural < hard);
  assert.ok(median(drills.left.aims) < -0.3 && median(drills.right.aims) > 0.3);
});

const points = (h) => h.map(([x, y]) => ({ x, y }));
function run(frames) {
  const thrown = [];
  const grip = new Grip({ onRelease: (move) => thrown.push(move) });
  frames.forEach((hands, i) => grip.update(hands.map(points), i * 33));
  return { grip, thrown };
}
test('a hand hidden for a moment, or seen twice, keeps hold of the paper', () => {
  const held = pose(0.5, 0.4, shut);
  const { grip, thrown } = run([[held], [held], [], [], [], [], [], [held, pose(0.51, 0.41)], [held]]);
  assert.ok(grip.closed);
  assert.equal(thrown.length, 0);
});
test('a throw that leaves the picture still counts', () => {
  const up = [0.4, 0.4, 0.3, 0.2, 0.1].map((y) => [pose(0.5, y, shut)]);
  const { grip, thrown } = run([...up, ...Array(14).fill([])]);
  assert.equal(grip.hand, null);
  assert.equal(thrown.length, 1);
  assert.ok(thrown[0].speed > 1);
});
test('an idle hand gives way to one that pinches', () => {
  const idle = pose(0.2, 0.4);
  const { grip } = run([[idle, pose(0.8, 0.4)], [idle, pose(0.8, 0.4, shut)]]);
  assert.ok(grip.closed && grip.hand.at.x > 0.7);
});
test('one open-looking frame does not let go', () => {
  const held = pose(0.5, 0.4, shut);
  const { grip, thrown } = run([[held], [held], [pose(0.5, 0.35)], [held], [held]]);
  assert.ok(grip.closed);
  assert.equal(thrown.length, 0);
});
test('aiming to one side changes the aim, not the strength', () => {
  const move = (side) => run([0, 0, 1, 2, 3, 4, 4].map((n, i) => [pose(0.5 + n * side, 0.4 - n * 0.03, i < 5 ? shut : {})])).thrown[0];
  const [straight, right] = [move(0), move(0.03)];
  assert.ok(Math.abs(straight.speed - right.speed) < 0.05 * straight.speed);
  assert.ok(Math.abs(straight.aim) < 0.05 && right.aim > 0.5);
});
