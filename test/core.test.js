import test from 'node:test';
import assert from 'node:assert/strict';
import { SCALES, noteName, noteForLength, frequency } from '../src/music.js';
import { renderString } from '../src/synth.js';
import { Engine, crossing } from '../src/engine.js';

// A hand whose pinch point is (x, y) and whose palm is 0.1 long.
function hand(x, y, gap = 0.1) {
  const p = Array.from({ length: 21 }, () => ({ x, y: y + 0.12 }));
  p[0] = { x, y: y + 0.2 };
  p[9] = { x, y: y + 0.1 };
  p[4] = { x: x - gap * 0.05, y };
  p[8] = { x: x + gap * 0.05, y };
  return p;
}
function setup() {
  const events = [];
  const e = new Engine((ev) => events.push(ev));
  let t = 0;
  const step = (...hands) => e.update(hands, (t += 33));
  const pull = (x1 = 0.3, x2 = 0.7, y = 0.2) => {
    for (let i = 0; i < 5; i++) step(hand(x1, y), hand(x2, y));
    for (let i = 0; i < 10; i++) step(hand(x1, y, 1), hand(x2, y, 1));
  };
  return { e, events, step, pull, count: (type) => events.filter((v) => v.type === type).length };
}

test('scales match the brief', () => {
  assert.equal(SCALES.five.length, 24);
  assert.deepEqual([...new Set(SCALES.five.map((m) => noteName(m).slice(0, -1)))].sort(), ['A♭', 'C', 'D', 'E♭', 'G']);
  assert.equal(new Set(SCALES.twelve.map((m) => m % 12)).size, 12);
});

test('longer strings are lower and jitter does not flip notes', () => {
  for (const mode of ['five', 'twelve']) {
    assert.ok(noteForLength(0.6, mode) < noteForLength(0.2, mode));
    const step = 0.62 / (SCALES[mode].length - 1);
    const n = noteForLength(0.1 + step * 5, mode);
    assert.equal(noteForLength(0.1 + step * 5.6, mode, n), n);
    assert.notEqual(noteForLength(0.1 + step * 5.7, mode, n), n);
  }
});

test('every note is in tune within 8 cents and decays', () => {
  const rate = 48000;
  for (const midi of new Set([...SCALES.five, ...SCALES.twelve])) {
    const s = renderString(midi, 0.6, rate);
    const f = frequency(midi);
    const from = 4800, len = 14400;
    // Peak of the spectrum near the fundamental.
    let best = 0, bestCents = 0;
    for (let c = -60; c <= 60; c += 2) {
      const w = (2 * Math.PI * f * 2 ** (c / 1200)) / rate;
      let re = 0, im = 0;
      for (let i = 0; i < len; i++) {
        const v = s[from + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / len));
        re += v * Math.cos(w * i);
        im += v * Math.sin(w * i);
      }
      const mag = re * re + im * im;
      if (mag > best) { best = mag; bestCents = c; }
    }
    assert.ok(Math.abs(bestCents) <= 8, `${noteName(midi)} off by ${bestCents} cents`);
    const rms = (a, n) => Math.sqrt(s.subarray(a, a + n).reduce((v, x) => v + x * x, 0) / n);
    assert.ok(rms(s.length - 9600, 4800) < rms(0, 4800) * 0.2, `${noteName(midi)} does not decay`);
    assert.ok(s.every(Number.isFinite));
  }
});

test('crossing finds the hit position', () => {
  const a = { x: 0, y: 1 }, b = { x: 4, y: 1 };
  assert.equal(crossing({ x: 1, y: 0 }, { x: 1, y: 2 }, a, b), 0.25);
  assert.equal(crossing({ x: 5, y: 0 }, { x: 5, y: 2 }, a, b), null);
});

test('two pinches leave one string in the air, silently', () => {
  const { e, pull, count } = setup();
  pull();
  assert.equal(e.strings.length, 1);
  assert.equal(e.strings[0].draft, false);
  assert.ok(Math.abs(e.strings[0].b.x - e.strings[0].a.x - 0.4) < 0.01);
  assert.equal(count('pluck'), 0);
});

test('a fast fingertip plucks once; a slow one does not; faster is stronger', () => {
  const { e, events, step, pull } = setup();
  pull();
  for (let i = 0; i < 12; i++) step();
  const flick = (dy) => {
    const before = events.length;
    for (let y = 0.05; y < 0.3; y += dy) step(hand(0.5, y, 1), hand(0.95, 0.5, 1));
    for (let i = 0; i < 12; i++) step(); // hands leave
    return events.slice(before).filter((v) => v.type === 'pluck');
  };
  assert.equal(flick(0.004).length, 0);
  const soft = flick(0.02);
  const hard = flick(0.09);
  assert.ok(soft.length && hard.length);
  assert.ok(hard[0].strength > soft[0].strength);
  assert.equal(e.strings.length, 1);
});

test('an end can be grabbed and restretched, and closing a string deletes it', () => {
  const { e, step, pull } = setup();
  pull();
  const before = e.strings[0].midi;
  const move = (to) => {
    const from = e.strings[0].b.x;
    for (let i = 0; i <= 10; i++) step(hand(from + ((to - from) * i) / 10, 0.2));
    for (let i = 0; i < 5; i++) step(hand(to, 0.2));
    for (let i = 0; i < 3; i++) step(hand(to, 0.2, 1));
  };
  move(0.5);
  assert.ok(e.strings[0].midi > before);
  move(0.32);
  assert.equal(e.strings.length, 0);
});

test('losing a hand mid-stretch keeps the string', () => {
  const { e, step } = setup();
  for (let i = 0; i < 5; i++) step(hand(0.3, 0.2), hand(0.7, 0.2));
  for (let i = 0; i < 12; i++) step();
  assert.equal(e.strings.length, 1);
  assert.equal(e.strings[0].draft, false);
});

test('layouts survive a save and load', () => {
  const { e, pull } = setup();
  e.mode = 'twelve';
  pull();
  const saved = JSON.parse(JSON.stringify(e.save()));
  e.clear();
  e.mode = 'five';
  e.load(saved, 0);
  assert.deepEqual(e.save(), saved);
});
