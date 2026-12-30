import { Hands, dist } from './hands.js';
import { noteForLength } from './music.js';

export { dist };

// All positions use the camera frame's width as 1 on both axes.
// No DOM or audio in here, so the gestures can be tested in Node.
const GRAB_RADIUS = 0.05;
const DELETE_LEN = 0.05;
const MAX_STRINGS = 12;
const MIN_SPEED = 0.2; // widths per second
const FULL_SPEED = 3;
const COOLDOWN = 70; // ms between plucks of one string
const SETTLE = 220; // ms after letting go, while the fingers open
const TIPS = [8, 12, 16, 20];

// Curled fingers trail behind a pointing one and would play the string twice.
const extended = (p, tip) => dist(p[tip], p[0]) > dist(p[tip - 2], p[0]);

// Where p→q crosses a→b, as a 0..1 position along a→b, or null.
export function crossing(p, q, a, b) {
  const rx = q.x - p.x, ry = q.y - p.y;
  const sx = b.x - a.x, sy = b.y - a.y;
  const d = rx * sy - ry * sx;
  if (Math.abs(d) < 1e-9) return null;
  const t = ((a.x - p.x) * sy - (a.y - p.y) * sx) / d;
  const u = ((a.x - p.x) * ry - (a.y - p.y) * rx) / d;
  // Half-open in t, so landing exactly on the string counts once.
  return t > 0 && t <= 1 && u >= 0 && u <= 1 ? u : null;
}

export class Engine {
  constructor(emit = () => {}) {
    this.emit = emit;
    this.mode = 'five';
    this.strings = [];
    this.nextString = 1;
    this.tapping = false; // song mode: strings are fixed and played with downward taps
    this.tracker = new Hands({ emit, onRelease: (hand, t) => hand.hold && this.#release(hand, t) });
  }

  get hands() {
    return this.tracker.list;
  }

  // detected: arrays of 21 {x, y} points. t: milliseconds.
  update(detected, t) {
    const live = this.tracker.update(detected, t);
    if (this.tapping) {
      for (const h of live) {
        if (h.previous && t - h.previousT < 200) this.tap(h.previous[8], h.points[8], t - h.previousT, t, h);
      }
      return;
    }

    const free = live.filter((h) => h.pinched && !h.hold);
    for (const hand of free) this.#grab(hand, t);
    const [a, b] = free.filter((h) => !h.hold);
    if (a && b && this.strings.length < MAX_STRINGS) {
      const s = this.add(a.pinch, b.pinch, t, true);
      this.#take(a, s, 'a', t);
      this.#take(b, s, 'b', t);
      this.emit({ type: 'pull' });
    }

    for (const hand of live) if (hand.hold) this.#stretch(hand, t);
    for (const hand of live) {
      if (!hand.pinched && hand.previous && t - hand.previousT < 120) {
        for (const i of TIPS) if (extended(hand.points, i)) this.sweep(hand.previous[i], hand.points[i], t - hand.previousT, t);
      }
    }
  }

  #grab(hand, t) {
    let best = null;
    for (const s of this.strings) {
      for (const end of ['a', 'b']) {
        const d = dist(s[end], hand.pinch);
        const taken = this.hands.some((h) => h.hold?.string === s && h.hold.end === end);
        if (!taken && d < GRAB_RADIUS && (!best || d < best.d)) best = { s, end, d };
      }
    }
    if (best) {
      this.#take(hand, best.s, best.end, t);
      this.emit({ type: 'grab', string: best.s });
    }
  }

  #take(hand, string, end, t) {
    hand.hold = { string, end, history: [{ t, ...hand.pinch, midi: string.midi }] };
  }

  #stretch(hand, t) {
    const { string: s, end, history } = hand.hold;
    s[end] = { ...hand.pinch };
    s.midi = noteForLength(dist(s.a, s.b), this.mode, s.midi);
    history.push({ t, ...hand.pinch, midi: s.midi });
    while (history.length > 2 && history[1].t <= t - 80) history.shift();
  }

  // Opening the fingers drags the pinch point, so go back to just before it.
  #release(hand, t) {
    const { string: s, end, history } = hand.hold;
    hand.hold = null;
    if (!this.strings.includes(s)) return;
    const { x, y, midi } = history[0];
    s[end] = { x, y };
    s.midi = noteForLength(dist(s.a, s.b), this.mode, midi);
    s.quietUntil = t + SETTLE;
    this.finish(s);
  }

  add(a, b, t, draft = false) {
    const s = { id: this.nextString++, a: { ...a }, b: { ...b }, draft, quietUntil: t, pluck: null };
    s.midi = noteForLength(dist(a, b), this.mode);
    this.strings.push(s);
    return s;
  }

  // A string let go while almost closed is thrown away.
  finish(s) {
    s.draft = false;
    if (dist(s.a, s.b) < DELETE_LEN) {
      this.strings = this.strings.filter((o) => o !== s);
      this.emit({ type: 'remove', string: s });
    } else this.emit({ type: 'place', string: s });
  }

  sweep(from, to, dt, t) {
    const speed = (dist(from, to) / Math.max(dt, 1)) * 1000;
    if (speed < MIN_SPEED) return;
    for (const s of this.strings) {
      if (s.draft || t < s.quietUntil) continue;
      const at = crossing(from, to, s.a, s.b);
      if (at === null) continue;
      const strength = Math.min(1, ((speed - MIN_SPEED) / (FULL_SPEED - MIN_SPEED)) ** 0.6);
      s.quietUntil = t + COOLDOWN;
      s.pluck = { t, at, strength };
      this.emit({ type: 'pluck', string: s, speed, strength, at });
    }
  }

  // Like a piano key: only a downward move plays, however slow, and the finger
  // has to lift again before the same string can repeat. `finger` remembers that.
  tap(from, to, dt, t, finger) {
    finger.spent ??= new Set();
    for (const s of this.strings) if (to.y < s.a.y - 0.02) finger.spent.delete(s.id);
    for (const s of this.strings) {
      const at = crossing(from, to, s.a, s.b);
      if (at === null) continue;
      if (to.y < from.y) this.emit({ type: 'upward', string: s });
      else if (!finger.spent.has(s.id)) {
        finger.spent.add(s.id);
        const speed = (dist(from, to) / Math.max(dt, 1)) * 1000;
        const strength = 0.4 + 0.6 * Math.min(1, speed / FULL_SPEED);
        s.pluck = { t, at, strength };
        this.emit({ type: 'pluck', string: s, speed, strength, at });
        return;
      }
    }
  }

  undo() {
    this.strings = this.strings.slice(0, -1);
    this.#dropHolds();
  }

  clear() {
    this.strings = [];
    this.#dropHolds();
  }

  #dropHolds() {
    for (const h of this.hands) if (h.hold && !this.strings.includes(h.hold.string)) h.hold = null;
  }

  save() {
    return { mode: this.mode, strings: this.strings.filter((s) => !s.draft).map(({ a, b, midi }) => ({ a, b, midi })) };
  }

  load(layout, t) {
    this.clear();
    this.mode = layout.mode;
    for (const { a, b, midi } of layout.strings) this.add(a, b, t).midi = midi;
  }
}
