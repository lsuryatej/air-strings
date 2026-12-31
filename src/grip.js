import { dist } from './hands.js';

// Follows the one hand that throws paper: pinch to hold it, open to let go.
// Tuned on recorded throws. Sizes are measured against how big the hand has
// recently looked, because a hand tipping forward seems to shrink.
const PINCH_ON = 0.22; // thumb to index finger, in hand sizes
const PINCH_OFF = 0.38;
const STILL = 0.11; // knuckle speed: opening a still hand gives 0.09 at most, the gentlest throw 0.15
const FIST = 0.85; // fingertips this near the wrist, in hand sizes
const LOST = 400; // a fast move can hide the hand for a quarter of a second
const MEMORY = 3000;
const TYPICAL = 0.12; // the hand size speeds are quoted for, in frame widths

const middle = (p, ids) => ({
  x: ids.reduce((n, i) => n + p[i].x, 0) / ids.length,
  y: ids.reduce((n, i) => n + p[i].y, 0) / ids.length,
});
const sizeOf = (p) => Math.max(dist(p[0], p[9]), 1.4 * dist(p[5], p[17]));

export class Grip {
  // onRelease gets { speed, aim, whole }, or null if the hand did not move, and the time.
  constructor({ onRelease = () => {} } = {}) {
    this.onRelease = onRelease;
    this.reset();
  }

  // Forgets the hand, without throwing.
  reset() {
    Object.assign(this, { hand: null, closed: false, opening: undefined, sizes: [], path: [] });
  }

  // detected: arrays of 21 {x, y} points. Returns the hand, or null when out of view.
  update(detected, t) {
    const old = this.hand;
    if (!detected.length) {
      if (this.opening !== undefined) this.#letGo(this.opening, t);
      if (old && t - old.t > LOST) {
        // It may have flown out of the picture, so judge by its last movement.
        if (this.closed) this.#letGo(this.#throw(), t);
        Object.assign(this, { hand: null, sizes: [], path: [] });
      }
      return null;
    }
    const hand = this.#pick(detected);
    const p = hand.points;
    this.sizes.push({ t, size: sizeOf(p) });
    while (t - this.sizes[0].t > MEMORY) this.sizes.shift();
    const sizes = this.sizes.map((s) => s.size).sort((a, b) => a - b);
    hand.t = t;
    hand.size = sizes[Math.floor(sizes.length * 0.85)];
    hand.gap = dist(p[4], p[8]) / hand.size;
    hand.pinch = middle(p, [4, 8]);
    this.hand = hand;
    this.path.push(hand);
    while (t - this.path[0].t > 1000) this.path.shift();

    // Fast moves can look open for a single frame, so wait for a second one.
    if (!this.closed) this.closed = hand.gap < PINCH_ON;
    else if (hand.gap <= PINCH_OFF) this.opening = undefined;
    else if (this.opening === undefined) this.opening = this.#throw();
    else this.#letGo(this.opening, t);
    hand.fist = !this.closed && [8, 12, 16, 20].every((i) => dist(p[i], p[0]) < FIST * hand.size);
    return hand;
  }

  #letGo(move, t) {
    this.closed = false;
    this.opening = undefined;
    this.onRelease(move, t);
  }

  // Stay with the same hand, unless it is idle and the other one pinches.
  #pick(detected) {
    const hands = detected.map((points) => ({ points, at: middle(points, [5, 9, 13, 17]) }));
    const old = this.hand;
    if (!old) return hands[0];
    const same = hands.reduce((a, b) => (dist(b.at, old.at) < dist(a.at, old.at) ? b : a));
    const other = !this.closed && hands.find((h) => {
      const size = sizeOf(h.points);
      return dist(h.at, same.at) > 1.5 * size && dist(h.points[4], h.points[8]) < PINCH_ON * size;
    });
    if (!other) return same;
    this.sizes = [];
    this.path = [];
    return other;
  }

  // Judged by the thumb, which hardly moves when the fingers open, over the last
  // moments before letting go. speed: its fastest upward movement, so aiming to
  // one side adds no strength. aim: how far it went sideways, in hand sizes.
  // Null if the hand itself stayed still.
  #throw() {
    const end = this.path.at(-1);
    const recent = this.path.filter((h) => end.t - h.t <= 300);
    const fastest = (moved) => {
      let best = 0;
      for (let i = 2; i < recent.length; i++) {
        const a = recent[i - 2], b = recent[i];
        best = Math.max(best, (1000 * moved(a, b)) / (b.t - a.t));
      }
      return (best * TYPICAL) / end.size;
    };
    if (fastest((a, b) => dist(a.at, b.at)) < STILL) return null;
    return {
      speed: fastest((a, b) => a.points[4].y - b.points[4].y),
      aim: (end.points[4].x - recent[0].points[4].x) / end.size,
      whole: this.#whole(end),
    };
  }

  // Another way to read the same throw, on trial in the aim test: from more of
  // the hand, and a steadier slope over several pictures instead of the fastest
  // two. On recorded throws it told soft from hard and left from right better.
  #whole(end) {
    const recent = this.path.filter((h) => end.t - h.t <= 320);
    let speed = 0;
    for (const [i, last] of recent.entries()) {
      const run = recent.slice(0, i + 1).filter((h) => last.t - h.t <= 130);
      if (run.length < 3) continue;
      const mid = (of) => run.reduce((n, h) => n + of(h), 0) / run.length;
      const t = mid((h) => h.t), y = mid((h) => h.pinch.y);
      const slope = run.reduce((n, h) => n + (h.t - t) * (h.pinch.y - y), 0) / run.reduce((n, h) => n + (h.t - t) ** 2, 0);
      speed = Math.max(speed, (-1000 * slope * TYPICAL) / end.size);
    }
    const x = (h) => middle(h.points, [0, 4, 5, 9, 13, 17]).x;
    return { speed, aim: (x(end) - x(this.path.find((h) => end.t - h.t <= 400))) / end.size };
  }
}
