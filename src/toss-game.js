// Air Toss rules and physics. Units: metres and seconds; x right, y up, z away.
// No DOM in here, so throws can be tested in Node.
import { POWERS, power } from './powers.js';
import { ROOMS } from './rooms.js';

export const BIN = { radius: 0.28, base: 0.2, height: 0.62 };
export const BALL = 0.07;
export const WALL = 7; // how far away the back wall is

// Launch speed of the player's natural flick, and how much more a harder one gives.
// By hand, strength strays so much that 2.5 left near throws short and sent far ones
// over. In two aim tests, 1.8 brought most throws nearer. Hidden targets are further
// apart, and always need the full difference.
export const USUAL = 5.56;
export const GRIP = { hand: 1.8, mouse: 2.5 };
const ROAM = 5; // the vacuum turns up at one side and leaves at the other, this far out
const AWAY = 9; // seconds it stays out of the room

const G = 9.8;
const ANGLE = (55 * Math.PI) / 180; // every throw leaves at this slope
const STEP = 1 / 240;

export const WARMUP_THROWS = 3;
export const SHEETS = 3; // misses allowed in a run
const BULLSEYE = 0.09; // metres from the middle of the bin for a bonus point
const NEAREST = 2.1; // any closer needs a flick too gentle to tell from opening a hand
const WEAK = 0.35; // share of a natural flick that is not a throw at all
const NATURAL = 3.2; // metres a natural flick should carry
const SIDEWAYS = 0.2; // aiming this far off the bin means aiming at something else: twice the stray of a straight throw
const REACH = 2; // hidden targets stand further out than a thumb comfortably moves, so it counts for more
const TRICKS = { furniture: 2, floor: 2, board: 1, rim: 1 }; // bonus for going in off something
const PULL = 0.9; // help towards a hidden target the first time, when it is a lucky find
const TAG = 0.24; // how near the ball has to pass to catch a power-up
const FIRST_TAG = 3; // baskets before the first one
const WIDE = 1.4;
const SPRUNG = { pull: 14, reach: 2.2 }; // a springy floor also sends the ball the right way
const AGAIN = 0.85; // and after that: they are small, so this does not fade like the bin's
// Recorded aimed throws moved the thumb about one hand size sideways, which
// should reach a bin near the wall.
export const AIM = 0.4;
// A point on the camera picture or window, as fractions, to a place in the room.
export const place = (fx, fy) => ({ x: (fx - 0.5) * 2.2, y: 1.9 - fy * 1.25 });
export const COMFORT = { hand: 0.4, mouse: 1.75 }; // a typical flick, until the player has warmed up

const outward = (aim) => Math.max(-1, Math.min(1, aim * REACH));

// Launch speed that lands a windless throw from height y0 in an opening at
// height y, z metres away.
export function perfectSpeed(y0, { z, y }) {
  const rise = Math.max(0.2, y0 - y + z * Math.tan(ANGLE));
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
  constructor({ random = Math.random, best = 0, emit = () => {}, typical = COMFORT.mouse, grip = GRIP.mouse, found = [], room = ROOMS[0] } = {}) {
    Object.assign(this, { random, best, emit, typical, grip, found, ball: null });
    this.paper = {}; // what the ball in hand does differently, from papers.js
    this.enter(room);
    this.comfort = typical; // this player's natural flick speed
    this.lean = 0; // how far to one side they point when aiming straight
    this.power = 1; // their own adjustment on top
    this.warmup = null; // flicks collected so far, while calibrating
    this.newRun();
  }

  enter(room) {
    this.room = room;
    this.targets = room.targets.map((t) => ({ ...t }));
  }

  // daily: a fixed list of throws to play instead of an endless run.
  newRun(daily = null) {
    this.daily = daily;
    this.marks = []; // how each daily throw went
    this.over = false;
    this.score = 0;
    this.baskets = 0; // sets the difficulty
    this.streak = 0;
    this.centres = 0; // dead centres in a row
    this.hits = new Set(); // hidden targets hit in this run
    this.slump = 0; // misses in a row
    this.powers = {}; // power-ups running, with the throws each has left
    this.tag = null; // the one hanging in the room: { id, x, y, z }
    this.quiet = 0; // throws since the last one hung there
    this.sheets = daily?.length ?? SHEETS;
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
    this.bin = { ...BIN, x: 0, z: NATURAL, y: BIN.height, floor: 0 };
    this.wind = 0;
    if (this.powers.wide) for (const k of ['radius', 'base']) this.bin[k] *= WIDE;
    if (this.daily) {
      const { x, z, wind } = this.daily[this.marks.length] ?? { x: 0, z: NATURAL, wind: 0 };
      Object.assign(this.bin, { x, z });
      this.wind = wind;
      return;
    }
    if (this.warmup) return;
    if (this.slump >= 2) return this.#hang();
    const either = () => this.random() * 2 - 1;
    if (n >= 2) {
      const by = either() * Math.min(1.7, 0.3 + n * 0.08);
      this.bin.z = Math.max(NEAREST, NATURAL + by);
    }
    // A wide bin keeps clear of the things beside it.
    if (n >= 4) this.bin.x = either() * Math.min(this.powers.wide ? 0.7 : 0.8, n * 0.05);
    if (n >= 5 && !this.powers.calm) {
      // Never a token breeze: wind is either worth aiming against or absent.
      const limit = Math.min(5, 1.6 + (n - 5) * 0.2);
      this.wind = Math.round(Math.sign(either()) * (0.6 + 0.4 * this.random()) * limit * 10) / 10;
    }
    this.#hang();
  }

  // Hangs a power-up where a good throw at the bin passes, on its way down.
  // It stays for two throws, then leaves for a few.
  #hang() {
    if (this.baskets < FIRST_TAG) return;
    this.quiet++;
    if (this.tag && this.tag.stay-- <= 0) {
      this.tag = null;
      this.quiet = 0;
    }
    if (!this.tag) {
      if (this.quiet < 3 || (this.quiet < 5 && this.random() < 0.5)) return;
      const useful = POWERS.filter(({ id }) => !this.powers[id] && id !== this.lastTag && (id !== 'calm' || this.baskets >= 5) && (id !== 'sheet' || this.sheets < SHEETS));
      this.tag = { id: useful[Math.floor(this.random() * useful.length * 0.999)].id, stay: 1, aside: (this.random() * 2 - 1) * 0.12 };
      this.lastTag = this.tag.id;
    }
    const y = 1.1, speed = perfectSpeed(y, this.bin);
    const t = (0.7 * this.bin.z) / (speed * Math.cos(ANGLE));
    Object.assign(this.tag, { x: this.bin.x * 0.7 + this.tag.aside, y: y + speed * Math.sin(ANGLE) * t - (G * t * t) / 2, z: this.bin.z * 0.7 });
  }

  // What was caught works from the next throw on. An extra sheet works at once,
  // so it can save the run.
  #catch(b) {
    b.caught = this.tag.id;
    this.tag = null;
    this.quiet = 0;
    if (b.caught === 'sheet') this.sheets++;
    this.emit({ type: 'catch', id: b.caught });
  }

  #usePowers(b) {
    for (const id of Object.keys(this.powers)) {
      if (power(id).throws && !--this.powers[id]) delete this.powers[id];
    }
    if (!b.caught) return;
    if (b.caught !== 'sheet') this.powers[b.caught] = power(b.caught).throws ?? 1;
    this.emit({ type: 'power', id: b.caught });
  }

  // How the ball in hand flies. Every ball flies the same in the daily throws,
  // so scores can be compared.
  get traits() {
    if (this.daily) return {};
    const t = { ...this.paper };
    if (this.powers.spring) Object.assign(t, { bounce: Math.max(1, t.bounce ?? 0), spring: true });
    if (this.powers.magnet) t.pull = 6;
    return t;
  }

  // Help with power and direction fades with each basket. Wind is only corrected
  // for hidden targets.
  get assist() {
    if (this.help !== undefined) return this.help; // set by the aim test
    if (this.warmup) return 0.85;
    if (this.daily) return 0.6;
    return Math.max(0.35, 0.75 - this.baskets * 0.02) + (this.slump >= 2 ? 0.15 : 0);
  }

  // What a throw is heading for: the bin, unless it clearly points at, or flies
  // on to, one of the hidden targets. Those not found yet win a close call.
  #headingFor(start, aim, own) {
    const off = (c, aim) => {
      const speed = perfectSpeed(start.y, c);
      const time = c.z / (speed * Math.cos(ANGLE));
      const x = c.x + (c.drift ?? 0) * time;
      let side = aim - (2 * (x - start.x)) / c.z;
      // Leaning into the wind is still aiming at it.
      const lean = (-0.22 * this.wind * time ** 2) / c.z;
      if (side * lean > 0) side = Math.abs(side) > Math.abs(lean) ? side - lean : 0;
      return { target: { ...c, x }, side, power: own - speed };
    };
    const bin = off(this.bin, aim);
    if (this.warmup || (Math.abs(bin.side) < SIDEWAYS && bin.power < 1.6)) return bin.target;
    let best = { miss: 1.25, target: bin.target };
    for (const t of this.targets) {
      const o = off(t, outward(aim));
      const miss = Math.hypot(o.side / 0.45, o.power / 2) * (this.found.includes(t.id) || t.drift ? 1.25 : 1);
      if (miss < best.miss && Math.abs(o.side) < Math.abs(bin.side) + 0.1) best = { miss, target: o.target };
    }
    return best.target;
  }

  // start: where the paper is, in metres. Returns false for a flick too weak to throw.
  throw(start, { vx, vy }) {
    if (this.ball || this.over || vy < this.comfort * (this.warmup ? WEAK / 2 : WEAK)) return false;
    const aim = vx / vy;
    this.warmup?.push({ vy, aim });
    // At the player's natural flick speed this reaches a bin at NATURAL.
    // Recorded soft throws were about 0.6 of natural and hard ones 1.6. By hand,
    // those should reach the nearest and furthest bins, which a logarithm gives.
    const launch = (grip) => Math.max(2.5, Math.min(9.5, USUAL + grip * Math.log((vy / this.comfort) * this.power)));
    const pointed = Math.max(-1, Math.min(1, aim - this.lean));
    const goal = this.#headingFor(start, pointed, launch(GRIP.mouse));
    const own = launch(goal.id ? GRIP.mouse : this.grip);
    const lucky = goal.id && !this.found.includes(goal.id);
    const assist = lucky ? PULL : goal.id ? AGAIN : this.assist;
    const perfect = perfectSpeed(start.y, goal);
    const speed = own + (perfect - own) * assist;
    // A floating ball takes the same path, but slowly.
    const traits = this.traits;
    const slow = Math.sqrt(traits.float ?? 1);
    const vz = speed * Math.cos(ANGLE) * slow;
    const side = (goal.id ? outward(pointed) : pointed) * vz * 0.5;
    const straight = ((goal.x - start.x) / goal.z) * vz - (goal.id ? 0.11 * this.wind * (traits.wind ?? 1) * (goal.z / vz) : 0);
    this.ball = {
      x: start.x,
      y: start.y,
      z: 0,
      vx: side + (straight - side) * assist,
      vy: speed * Math.sin(ANGLE) * slow,
      vz,
      traits,
      power: own / perfect,
      goal: goal.id ?? 'bin', // what the throw was taken to be aimed at
      spin: 0,
      bounces: 0,
      inside: null, // the bin or target it fell into
      centre: false,
      age: 0,
      result: null,
    };
    return true;
  }

  update(dt) {
    for (const t of this.targets) {
      if (t.drift && (t.x += t.drift * dt) > ROAM + AWAY * t.drift) t.x = -ROAM;
    }
    const b = this.ball;
    if (!b) return;
    for (this.rest = (this.rest ?? 0) + dt; this.rest >= STEP; this.rest -= STEP) this.#step(b);
    if (b.result && b.age > b.endAt) {
      if (this.warmup?.length >= WARMUP_THROWS) this.#calibrate();
      this.#usePowers(b);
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
    if (flying && !b.inside) b.vx += this.wind * 0.22 * (b.traits.wind ?? 1) * STEP;
    const steer = b.steer ?? (b.goal === 'bin' && b.traits.pull && { pull: b.traits.pull, reach: 1.2 });
    if (flying && steer && !b.inside) this.#steer(b, steer);
    b.vy -= G * (b.inside ? 1 : b.traits.float ?? 1) * STEP;
    b.x += b.vx * STEP;
    b.y += b.vy * STEP;
    b.z += b.vz * STEP;
    b.spin += (b.vx + b.vz) * STEP * 2;

    if (this.tag && Math.hypot(b.x - this.tag.x, b.y - this.tag.y, b.z - this.tag.z) < TAG) this.#catch(b);
    if (b.inside) b.fell || this.#rattle(b, b.inside);
    else {
      for (const c of [this.bin, ...this.targets]) this.#meet(b, c, before);
      for (const s of this.room.solids) this.#knock(b, s);
      if (b.z > WALL - BALL && b.vz > 0) {
        b.vz *= -0.35;
        this.emit({ type: 'bounce' });
      }
    }

    if (b.inside?.through && b.y < b.inside.floor + BALL) b.fell = true;
    const ground = (b.fell ? 0 : b.inside?.floor ?? 0) + BALL;
    if (b.y < ground) {
      b.y = ground;
      const lively = !b.inside && b.bounces < (b.traits.bounce ?? 0);
      const landed = b.vy < -0.6;
      if (landed) this.emit({ type: 'bounce' });
      const sprung = lively && b.traits.spring;
      b.vy = landed ? -b.vy * (sprung ? 0.95 : lively ? 0.72 : 0.3) : 0;
      if (sprung) b.steer = SPRUNG;
      b.vx *= b.vy ? (lively ? 0.8 : 0.6) : 0.98;
      b.vz *= b.vy ? (lively ? 0.8 : 0.6) : 0.98;
      if (landed) b.bounces++;
      if (lively) b.off = 'floor';
      if (!b.inside && !lively) this.#end('miss');
    }
    // Paper can also come to rest on the furniture.
    if (!b.result && b.age > 4) this.#end('miss');
  }

  // Steers a ball that is coming down near the bin towards its middle.
  #steer(b, { pull, reach }) {
    const g = G * (b.traits.float ?? 1), up = b.vy;
    const fall = b.y - this.bin.y;
    if (b.result || fall < 0.02) return;
    const t = Math.max(0.04, (up + Math.sqrt(up * up + 2 * g * fall)) / g);
    const x = (this.bin.x - b.x) / t - b.vx, z = (this.bin.z - b.z) / t - b.vz;
    if (Math.hypot(x, z) * t > reach) return; // out of its reach
    const k = Math.min(1, pull * STEP);
    b.vx += x * k;
    b.vz += z * k;
  }

  // Bounces around inside what it fell into.
  #rattle(b, c) {
    if (c.drift) b.x += c.drift * STEP;
    const dx = b.x - c.x, dz = b.z - c.z;
    const r = Math.hypot(dx, dz);
    const deep = Math.max(0, Math.min(1, (b.y - c.floor) / (c.y - c.floor)));
    const wall = Math.max(0.01, c.base + (c.radius - c.base) * deep - BALL);
    if (r <= wall) return;
    b.x = c.x + (dx / r) * wall;
    b.z = c.z + (dz / r) * wall;
    b.vx *= -0.3;
    b.vz *= -0.3;
  }

  // Goes into an open container, clips its rim or hits its side.
  #meet(b, c, before) {
    if (b.inside || b.y < c.floor - BALL) return;
    const dx = b.x - c.x, dz = b.z - c.z;
    const r = Math.hypot(dx, dz);
    if (r >= c.radius + BALL) return;
    if (before >= c.y && b.y < c.y) {
      if (r < c.radius - BALL * 0.4) {
        // It may still roll in after a miss has been called, but that is too late.
        if (b.result) return;
        b.inside = c;
        b.centre = !c.id && r < BULLSEYE;
        this.#end('in');
        return;
      }
      // Clips the rim: kicks away from the centre line of the rim it hit.
      b.off ??= 'rim';
      const out = r > c.radius && !b.traits.soft ? 1 : -1;
      b.y = c.y;
      b.vy = Math.abs(b.vy) * 0.4;
      b.vx = b.vx * 0.3 + (dx / r) * out * 0.7;
      b.vz = b.vz * 0.3 + (dz / r) * out * 0.7;
      this.emit({ type: 'rim', id: c.id });
    } else if (b.y < c.y) {
      const into = (b.vx * dx + b.vz * dz) / r;
      if (into >= 0) return;
      b.vx -= (1.4 * into * dx) / r;
      b.vz -= (1.4 * into * dz) / r;
      this.emit({ type: 'rim', id: c.id });
    }
  }

  // Bounces off a box.
  #knock(b, s) {
    const near = (p, mid, half) => Math.max(mid - half, Math.min(mid + half, p));
    const n = { x: b.x - near(b.x, s.x, s.w), y: b.y - near(b.y, s.y, s.h), z: b.z - near(b.z, s.z, s.d) };
    const gap = Math.hypot(n.x, n.y, n.z);
    if (gap >= BALL || !gap) return;
    for (const k of ['x', 'y', 'z']) {
      n[k] /= gap;
      b[k] += n[k] * (BALL - gap);
    }
    const into = b.vx * n.x + b.vy * n.y + b.vz * n.z;
    if (into >= 0) return;
    const lift = into < -0.6 ? 1.35 : 1;
    b.vx -= lift * into * n.x;
    b.vy -= lift * into * n.y;
    b.vz -= lift * into * n.z;
    if (n.y > 0.7) {
      b.vx *= 0.985;
      b.vz *= 0.985;
    }
    if (into < -0.6) this.emit({ type: 'bounce' });
    b.off = s.board ? 'board' : 'furniture';
  }

  #end(result) {
    const b = this.ball;
    if (b.result) return;
    b.result = result;
    b.endAt = b.age + (result === 'in' ? 1 : 0.7);
    if (result === 'in') {
      const { id, name } = b.inside;
      const trick = b.off;
      const { extra = 0, centre = 0, trick: flair = 0, lucky = 0 } = b.traits;
      const luck = lucky && this.random() < 1 / 3 ? lucky : 0;
      const each = (id ? b.inside.points : b.centre ? 2 + centre : 1) + (trick ? TRICKS[trick] + flair : 0) + extra + luck;
      const points = each * (this.powers.double ? 2 : 1);
      const isNew = Boolean(id) && !this.found.includes(id);
      if (isNew) this.found.push(id);
      if (!this.warmup) {
        this.score += points;
        this.baskets++;
      }
      this.streak++;
      this.centres = b.centre ? this.centres + 1 : 0;
      if (id) this.hits.add(id);
      this.slump = 0;
      if (this.daily) this.#mark(id ? 'find' : b.centre ? 'centre' : 'in');
      else this.best = Math.max(this.best, this.score);
      this.emit({ type: 'in', points, centre: b.centre, streak: this.streak, id, name, isNew, trick, luck });
      return;
    }
    const long = b.z - this.bin.z;
    const wide = b.x - this.bin.x;
    const why = Math.abs(wide) > Math.abs(long) ? (wide > 0 ? 'Too far right' : 'Too far left') : long > 0 ? 'Too hard' : 'Too soft';
    this.streak = this.centres = 0;
    const saved = Boolean(this.powers.net);
    if (this.daily) this.#mark('miss');
    else if (!this.warmup) {
      this.slump++;
      if (saved) delete this.powers.net;
      else this.sheets--;
    }
    this.emit({ type: 'miss', why, sheets: this.sheets, saved });
  }
  // Each daily throw uses up a sheet, in or not.
  #mark(how) {
    this.marks.push(how);
    this.sheets--;
  }
}
