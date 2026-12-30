// Paper toss rules and physics. Units: metres and seconds; x right, y up, z away.
// No DOM in here, so throws can be tested in Node.
export const BIN = { radius: 0.28, base: 0.2, height: 0.62 };
export const BALL = 0.07;
const G = 9.8;
const ANGLE = (55 * Math.PI) / 180; // every throw leaves at this slope
const STEP = 1 / 240;

export const WARMUP_THROWS = 3;
export const SHEETS = 3; // misses allowed in a run
const BULLSEYE = 0.09; // metres from the middle of the bin for a bonus point
const NEAREST = 2.1; // any closer needs a flick too gentle to tell from opening a hand
const WEAK = 0.35; // share of a natural flick that is not a throw at all
const NATURAL = 3.2; // metres a natural flick should carry
export const COMFORT = { hand: 0.4, mouse: 1.75 }; // a typical flick, until the player has warmed up

// Launch speed that lands a windless throw from height y0 in a bin z metres away.
function perfectSpeed(y0, z) {
  const rise = Math.max(0.2, y0 - BIN.height + z * Math.tan(ANGLE));
  return Math.sqrt((G * z * z) / (2 * Math.cos(ANGLE) ** 2 * rise));
}

// Fastest upward movement in the last moments before letting go.
// history: [{t, x, y}] in window widths and milliseconds. Used for the mouse.
export function flick(history, t) {
  let best = { vx: 0, vy: 0 };
  const recent = history.filter((p) => t - p.t <= 220);
  for (let i = 2; i < recent.length; i++) {
    const a = recent[i - 2], b = recent[i];
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) continue;
    const vy = (a.y - b.y) / dt;
    if (vy > best.vy) best = { vx: (b.x - a.x) / dt, vy };
  }
  return best;
}

export class Game {
  constructor({ random = Math.random, best = 0, emit = () => {}, typical = COMFORT.mouse } = {}) {
    Object.assign(this, { random, best, emit, typical, ball: null });
    this.comfort = typical; // this player's natural flick speed
    this.lean = 0; // how far to one side they point when aiming straight
    this.power = 1; // their own adjustment on top
    this.warmup = null; // flicks collected so far, while calibrating
    this.newRun();
  }

  newRun() {
    this.over = false;
    this.score = 0;
    this.baskets = 0; // sets the difficulty
    this.streak = 0;
    this.slump = 0; // misses in a row
    this.sheets = SHEETS;
    this.setUp();
  }

  startWarmup() {
    this.warmup = [];
    this.comfort = this.typical;
    this.lean = 0;
    this.newRun();
  }

  // Each basket makes the next one a little harder. Two misses in a row bring
  // one easy throw, so nobody gets stuck.
  setUp() {
    const n = this.baskets;
    this.ball = null;
    this.bin = { x: 0, z: NATURAL };
    this.wind = 0;
    if (this.warmup || this.slump >= 2) return;
    const either = () => this.random() * 2 - 1;
    if (n >= 2) {
      const by = either() * Math.min(1.7, 0.3 + n * 0.08);
      this.bin.z = Math.max(NEAREST, NATURAL + by);
    }
    if (n >= 4) this.bin.x = either() * Math.min(0.8, n * 0.05);
    if (n >= 5) {
      // Never a token breeze: wind is either worth aiming against or absent.
      const limit = Math.min(5, 1.6 + (n - 5) * 0.2);
      this.wind = Math.round(Math.sign(either()) * (0.6 + 0.4 * this.random()) * limit * 10) / 10;
    }
  }

  // Help with power and direction fades with each basket. Wind is never corrected.
  get assist() {
    if (this.warmup) return 0.85;
    return Math.max(0.35, 0.75 - this.baskets * 0.02) + (this.slump >= 2 ? 0.15 : 0);
  }

  // start: where the paper is, in metres. Returns false for a flick too weak to throw.
  throw(start, { vx, vy }) {
    if (this.ball || this.over || vy < this.comfort * (this.warmup ? WEAK / 2 : WEAK)) return false;
    const aim = vx / vy;
    this.warmup?.push({ vy, aim });
    const perfect = perfectSpeed(start.y, this.bin.z);
    // At the player's natural flick speed this reaches a bin at NATURAL.
    // Recorded soft throws were about 0.6 of natural and hard ones 1.6. Those
    // should reach the nearest and furthest bins, which a logarithm gives.
    const own = Math.max(2.5, Math.min(9.5, 5.56 + 2.5 * Math.log((vy / this.comfort) * this.power)));
    const speed = own + (perfect - own) * this.assist;
    const vz = speed * Math.cos(ANGLE);
    const side = Math.max(-1, Math.min(1, aim - this.lean)) * vz * 0.5;
    const straight = ((this.bin.x - start.x) / this.bin.z) * vz;
    this.ball = {
      x: start.x,
      y: start.y,
      z: 0,
      vx: side + (straight - side) * this.assist,
      vy: speed * Math.sin(ANGLE),
      vz,
      power: own / perfect,
      spin: 0,
      inside: false,
      centre: false,
      age: 0,
      result: null,
    };
    return true;
  }

  update(dt) {
    const b = this.ball;
    if (!b) return;
    for (this.rest = (this.rest ?? 0) + dt; this.rest >= STEP; this.rest -= STEP) this.#step(b);
    if (b.result && b.age > b.endAt) {
      if (this.warmup?.length >= WARMUP_THROWS) this.#calibrate();
      this.setUp();
      if (this.sheets === 0) {
        this.over = true;
        this.emit({ type: 'over', score: this.score, baskets: this.baskets });
      }
    }
  }

  // The middle of the three throws, so one odd one does not skew it.
  #calibrate() {
    const middle = (key) => this.warmup.map((w) => w[key]).sort((a, b) => a - b)[1];
    this.comfort = middle('vy');
    this.lean = Math.max(-0.4, Math.min(0.4, middle('aim')));
    this.warmup = null;
    this.newRun();
    this.emit({ type: 'calibrated', comfort: this.comfort, lean: this.lean });
  }

  #step(b) {
    b.age += STEP;
    const before = b.y;
    const flying = b.y > BALL || Math.abs(b.vy) > 0.3;
    if (flying && !b.inside) b.vx += this.wind * 0.22 * STEP;
    b.vy -= G * STEP;
    b.x += b.vx * STEP;
    b.y += b.vy * STEP;
    b.z += b.vz * STEP;
    b.spin += (b.vx + b.vz) * STEP * 2;

    let dx = b.x - this.bin.x;
    let dz = b.z - this.bin.z;
    let r = Math.hypot(dx, dz);
    if (b.inside) {
      const wall = BIN.base + (BIN.radius - BIN.base) * Math.max(0, b.y / BIN.height) - BALL;
      if (r > wall) {
        b.x = this.bin.x + (dx / r) * wall;
        b.z = this.bin.z + (dz / r) * wall;
        b.vx *= -0.3;
        b.vz *= -0.3;
      }
    } else if (before >= BIN.height && b.y < BIN.height && r < BIN.radius + BALL) {
      if (r < BIN.radius - BALL * 0.4) {
        b.inside = true;
        b.centre = r < BULLSEYE;
        this.#end('in');
      } else {
        // Clips the rim: kicks away from the centre line of the rim it hit.
        const out = r > BIN.radius ? 1 : -1;
        b.y = BIN.height;
        b.vy = Math.abs(b.vy) * 0.4;
        b.vx = b.vx * 0.3 + (dx / r) * out * 0.7;
        b.vz = b.vz * 0.3 + (dz / r) * out * 0.7;
        this.emit({ type: 'rim' });
      }
    } else if (b.y < BIN.height && r < BIN.radius + BALL) {
      // Hits the outside of the bin.
      const into = (b.vx * dx + b.vz * dz) / r;
      if (into < 0) {
        b.vx -= (1.4 * into * dx) / r;
        b.vz -= (1.4 * into * dz) / r;
        this.emit({ type: 'rim' });
      }
    }

    if (b.y < BALL) {
      b.y = BALL;
      if (b.vy < -0.6) this.emit({ type: 'bounce' });
      b.vy = b.vy < -0.6 ? -b.vy * 0.3 : 0;
      b.vx *= b.vy ? 0.6 : 0.98;
      b.vz *= b.vy ? 0.6 : 0.98;
      if (!b.inside) this.#end('miss');
    }
  }

  #end(result) {
    const b = this.ball;
    if (b.result) return;
    b.result = result;
    b.endAt = b.age + (result === 'in' ? 1 : 0.7);
    if (result === 'in') {
      const points = b.centre ? 2 : 1;
      if (!this.warmup) {
        this.score += points;
        this.baskets++;
      }
      this.streak++;
      this.slump = 0;
      this.best = Math.max(this.best, this.score);
      this.emit({ type: 'in', points, centre: b.centre, streak: this.streak });
      return;
    }
    const long = b.z - this.bin.z;
    const wide = b.x - this.bin.x;
    const why = Math.abs(wide) > Math.abs(long) ? (wide > 0 ? 'Too far right' : 'Too far left') : long > 0 ? 'Too hard' : 'Too soft';
    this.streak = 0;
    if (!this.warmup) {
      this.slump++;
      this.sheets--;
    }
    this.emit({ type: 'miss', why, sheets: this.sheets });
  }
}
