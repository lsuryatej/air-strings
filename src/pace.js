// Decides how often to draw the game, and in how much detail the device can afford.
export const LEVELS = [
  { pixels: 1.5, shadows: 2048 },
  { pixels: 1.25, shadows: 1024 },
  { pixels: 1, shadows: 512 },
];
const SMOOTH = 21; // milliseconds a frame: about 48 a second
const WINDOW = 45; // frames
const GAIN = 0.9; // a step down has to save at least a tenth
const WORSE = 1.25; // slower by this much, later on: the device has got hot or busy
const SHORTEST = 10; // milliseconds between frames

// Quick screens ask for 120 frames a second. Drawing every other one looks the same here,
// and keeps a laptop from heating up until it has to slow itself down.
export const isEarly = (ms) => ms < SHORTEST;

export class Pace {
  constructor(level = 0) {
    Object.assign(this, { level, times: [], before: null, settled: null });
  }

  // ms: how long the last frame took. Returns true when the level changed.
  frame(ms) {
    if (ms > 250) return false; // a hidden page, not a slow one
    this.times.push(ms);
    if (this.times.length < WINDOW) return false;
    const usual = this.times.sort((a, b) => a - b)[WINDOW >> 1];
    this.times = [];
    if (this.settled) {
      if (usual < this.settled * WORSE) return false;
      this.settled = null;
    }
    // Some browsers draw 30 times a second to save battery. Less detail would not help.
    if (this.before && usual > this.before * GAIN) {
      this.level--;
      this.settled = usual;
      this.before = null;
      return true;
    }
    this.before = null;
    if (usual <= SMOOTH || this.level === LEVELS.length - 1) return false;
    this.before = usual;
    this.level++;
    return true;
  }
}
