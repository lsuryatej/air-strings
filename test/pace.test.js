import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, Pace } from '../src/pace.js';

const run = (pace, cost, frames = 600) => {
  for (let i = 0; i < frames; i++) pace.frame(cost(pace.level));
  return pace.level;
};

test('a quick device keeps all the detail', () => assert.equal(run(new Pace(), () => 16.7), 0));

test('a slow device drops detail until it is smooth, and no further', () => {
  assert.equal(run(new Pace(), (level) => [48, 30, 18, 12][level]), 2);
});

test('a very slow device ends at the least detail', () => {
  assert.equal(run(new Pace(1), (level) => [90, 70, 50, 35][level]), LEVELS.length - 1);
});

test('a browser that caps the frame rate keeps its detail', () => assert.equal(run(new Pace(), () => 33.3), 0));

test('coming back to a hidden page is not taken for a slow device', () => {
  const pace = new Pace();
  for (let i = 0; i < 200; i++) pace.frame(i % 3 ? 16.7 : 4000);
  assert.equal(pace.level, 0);
});
