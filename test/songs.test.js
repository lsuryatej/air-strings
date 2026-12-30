import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../src/engine.js';
import { Lesson, SONGS, songStrings } from '../src/songs.js';

test('songs parse, fit on screen and use at most 8 strings', () => {
  for (const song of SONGS) {
    assert.ok(song.pitches.length >= 3 && song.pitches.length <= 8, song.title);
    for (const s of song.steps) {
      assert.ok(Number.isInteger(s.midi) && s.beats > 0 && s.number >= 1, `${song.title}: ${JSON.stringify(s)}`);
    }
    const strings = songStrings(song);
    assert.ok(strings[0].a.x >= 0.04 && strings.at(-1).b.x <= 0.96);
  }
});

test('a lesson waits for the right string', () => {
  const l = new Lesson(SONGS[0]);
  assert.equal(l.hit(60), false);
  assert.equal(l.index, 0);
  for (const s of SONGS[0].steps) assert.ok(l.hit(s.midi));
  assert.ok(l.done);
  assert.equal(l.mistakes, 1);
});

test('repeats counts taps in a row', () => {
  const l = new Lesson(SONGS.find((s) => s.title === 'Jingle Bells'));
  assert.equal(l.repeats, 7);
});

test('taps play downward only, even slow ones, and need a lift to repeat', () => {
  const plucks = [];
  const e = new Engine((v) => v.type === 'pluck' && plucks.push(v));
  e.tapping = true;
  e.add({ x: 0.4, y: 0.3 }, { x: 0.6, y: 0.3 }, 0);
  const finger = {};
  let t = 0;
  let y = 0.25;
  const to = (next, step = 0.004) => {
    while (Math.abs(next - y) > 1e-9) {
      const from = y;
      y += Math.max(-step, Math.min(step, next - y));
      e.tap({ x: 0.5, y: from }, { x: 0.5, y }, 33, (t += 33), finger);
    }
  };
  to(0.31);
  assert.equal(plucks.length, 1);
  for (let i = 0; i < 5; i++) { to(0.295); to(0.305); } // trembling on the string
  assert.equal(plucks.length, 1);
  to(0.25);
  assert.equal(plucks.length, 1);
  to(0.35, 0.06);
  assert.equal(plucks.length, 2);
});
