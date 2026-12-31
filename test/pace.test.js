import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, Pace, isEarly } from '../src/pace.js';

const run = (pace, cost, frames = 600) => {
  for (let i = 0; i < frames; i++) pace.frame(cost(pace.level));
  return pace.level;
};

test('a quick device keeps all the detail', () => assert.equal(run(new Pace(), () => 16.7), 0));

test('a slow device drops detail until it is smooth, and no further', () => {
  assert.equal(run(new Pace(), (level) => [48, 30, 18, 12][level]), 2);
});

test('a very slow device ends at the least detail', () => {
  assert.equal(run(new Pace(), (level) => [90, 70, 50][level]), LEVELS.length - 1);
});

test('a browser that caps the frame rate keeps its detail', () => assert.equal(run(new Pace(), () => 33.3), 0));

test('coming back to a hidden page is not taken for a slow device', () => {
  const pace = new Pace();
  for (let i = 0; i < 200; i++) pace.frame(i % 3 ? 16.7 : 4000);
  assert.equal(pace.level, 0);
});

test('a device that slows down later, when hot, drops detail then', () => {
  const pace = new Pace();
  assert.equal(run(pace, () => 33.3), 0); // capped at 30, so detail made no difference
  assert.equal(run(pace, (level) => [60, 45, 30][level]), 2);
});

test('settling does not make the detail go up and down', () => {
  const pace = new Pace();
  let changes = 0;
  for (let i = 0; i < 6000; i++) changes += pace.frame(33.3 + (i % 5));
  assert.equal(changes, 2); // one step down, and back
});

test('quick screens draw about 60 to 90 times a second, and slower ones every time', () => {
  const rate = (hz) => {
    let last = 0, drawn = 0;
    for (let i = 1; i <= hz; i++) {
      const t = (i * 1000) / hz;
      if (isEarly(t - last)) continue;
      last = t;
      drawn++;
    }
    return drawn;
  };
  for (const hz of [30, 60, 75, 90]) assert.equal(rate(hz), hz);
  for (const hz of [120, 144, 165, 240]) assert.ok(rate(hz) >= 60 && rate(hz) <= 90, `${hz}: ${rate(hz)}`);
});
