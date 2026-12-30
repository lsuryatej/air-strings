// Follows up to two hands between frames and detects pinches.
// Positions use the camera frame's width as 1 on both axes.
const PINCH_ON = 0.25; // thumb-index gap / palm size
const PINCH_OFF = 0.38;

export const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

export class Hands {
  constructor({ emit = () => {}, onRelease = () => {}, lostAfter = 250 } = {}) {
    Object.assign(this, { emit, onRelease, lostAfter, list: [], next: 1 });
  }

  // detected: arrays of 21 {x, y} points. t: milliseconds. Returns the hands seen now.
  update(detected, t) {
    this.#match(detected, t);
    const live = this.list.filter((h) => h.seen === t);
    for (const hand of live) this.#pinch(hand, t);
    return live;
  }

  // Match by wrist position. Left/right labels swap when hands cross.
  #match(detected, t) {
    const pairs = [];
    for (const hand of this.list) {
      for (const points of detected) pairs.push({ hand, points, d: dist(hand.points[0], points[0]) });
    }
    pairs.sort((p, q) => p.d - q.d);
    const used = new Set();
    for (const { hand, points, d } of pairs) {
      if (d > 0.35 || used.has(hand) || used.has(points)) continue;
      used.add(hand).add(points);
      hand.previous = hand.points;
      hand.previousT = hand.seen;
      hand.points = points;
      hand.seen = t;
    }
    for (const points of detected) {
      if (used.has(points)) continue;
      this.list.push({ id: this.next++, points, previous: null, seen: t, pinched: false, hold: null });
      this.emit({ type: 'hand' });
    }
    this.list = this.list.filter((hand) => {
      if (t - hand.seen < this.lostAfter) return true;
      if (hand.pinched) this.onRelease(hand, t);
      this.emit({ type: 'lost' });
      return false;
    });
  }

  #pinch(hand, t) {
    const p = hand.points;
    const palm = dist(p[0], p[9]) || 1e-6;
    hand.gap = dist(p[4], p[8]) / palm;
    const at = { x: (p[4].x + p[8].x) / 2, y: (p[4].y + p[8].y) / 2 };
    const old = hand.pinch;
    if (old) {
      // Smooth a still hand heavily and a moving hand barely.
      const k = Math.min(1, 0.3 + dist(old, at) * 30);
      at.x = old.x + (at.x - old.x) * k;
      at.y = old.y + (at.y - old.y) * k;
    }
    hand.pinch = at;
    if (!hand.pinched && hand.gap < PINCH_ON) {
      hand.pinched = true;
      this.emit({ type: 'pinch', gap: hand.gap });
    } else if (hand.pinched && hand.gap > PINCH_OFF) {
      hand.pinched = false;
      this.onRelease(hand, t);
    }
  }
}
