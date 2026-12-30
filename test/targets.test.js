import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS } from '../src/rooms.js';
import { PLAYERS, stolen, sweetSpot, tryFor } from '../tools/targets.js';

const real = PLAYERS['as recorded'];
for (const room of ROOMS) {
  const all = room.targets.map((t) => t.id);
  const conditions = { 'first time': {}, 'once found': { found: all }, 'late in a windy run': { found: all, baskets: 10, wind: 2 }, 'wind the other way': { found: all, baskets: 10, wind: -2 } };
  test(`${room.name}: no target needs a bigger sideways move than people make`, () => {
    for (const [when, options] of Object.entries(conditions)) {
      for (const id of all) {
        const spot = sweetSpot(room, id, options);
        assert.ok(spot, `${id} can be hit ${when}`);
        assert.ok(spot.least <= 1.2, `${id} ${when}: needs ${spot.least.toFixed(1)} hand sizes`);
      }
    }
  });
  for (const [when, options] of Object.entries(conditions)) {
    test(`${room.name}, ${when}: throws like the recorded ones hit every target`, () => {
      // Harder ones may be missed more, but have to be worth it: points per throw.
      const worth = room.targets.map((t) => [t.id, tryFor(room, t.id, real, options, 300).hit * t.points]);
      const least = when === 'first time' ? 0.45 : 0.25;
      assert.deepEqual(worth.filter(([, points]) => points < least), [], `below ${least}`);
    });
  }
  test(`${room.name}: throws meant for the bin rarely go to a target`, () => {
    for (const player of Object.values(PLAYERS)) assert.ok(stolen(room, player) < 0.05, `${stolen(room, player)}`);
  });
}
