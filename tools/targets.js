// Throws at every hidden target the way a real hand does, to show how often each
// one is hit and why the rest miss.   node tools/targets.js [room]
import { ROOMS } from '../src/rooms.js';
import { AIM, GRIP, Game } from '../src/toss-game.js';

// From the recorded pinch throws. move: how far the thumb goes sideways when
// aiming to one side, in hand sizes, and how much that varies. power: how much
// strength varies. reads: how much of the difference in distance or direction
// between targets they allow for.
export const PLAYERS = {
  'as recorded': { move: 0.9, varies: 0.3, power: 0.31, reads: 0.6 },
  practised: { varies: 0.15, power: 0.16, reads: 0.9 }, // has learned how far to move for each target
};
export const FURTHEST = 1.8; // the biggest sideways move in any recorded throw
const STRAIGHT = 0.12; // how much the thumb strays when aiming straight

// Repeatable, so a test gives the same answer every time.
export function dice(seed) {
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  return { random, gauss };
}

// One throw with the thumb moving `move` hand sizes sideways.
export function toss(room, power, move, { found = [], wind = 0, baskets = 0, x = 0, roamer = null, grip = GRIP.hand } = {}) {
  let end = null;
  const g = new Game({ random: () => 0.5, found: [...found], room, grip, emit: (e) => ['in', 'miss'].includes(e.type) && (end ??= e) });
  Object.assign(g, { wind, baskets });
  if (roamer !== null) g.targets.find((t) => t.drift).x = roamer;
  if (!g.throw({ x, y: 1.1 }, { vx: AIM * move * power * g.comfort, vy: power * g.comfort })) return { why: 'too weak' };
  const { goal } = g.ball;
  while (g.ball) g.update(1 / 60);
  return { in: end.type === 'in' ? end.id ?? 'bin' : null, goal };
}

const ROAMER = -1.5; // where the moving target is when someone goes for it

// The move and strength at the middle of everything that hits a target, by itself.
export function sweetSpot(room, id, options = {}) {
  const hits = [];
  for (let p = 0.6; p < 3.6; p *= 1.14) {
    for (let m = -FURTHEST; m <= FURTHEST; m += 0.2) if (toss(room, p, m, { roamer: ROAMER, ...options }).in === id) hits.push([p, m]);
  }
  if (!hits.length) return null;
  const mid = (i) => hits.map((h) => h[i]).sort((a, b) => a - b)[hits.length >> 1];
  const reach = hits.map((h) => Math.abs(h[1]));
  return { power: mid(0), move: mid(1), least: Math.min(...reach), size: hits.length };
}

export function tryFor(room, id, player, options = {}, count = 400) {
  const { gauss } = dice(7);
  const spot = sweetSpot(room, id, options);
  const tally = { spot, hit: 0, 'taken for the bin': 0, 'taken for another target': 0, 'aimed right, missed': 0 };
  if (!spot) return tally;
  const t = room.targets.find((t) => t.id === id);
  const angle = (2 * (t.drift ? ROAMER : t.x)) / t.z;
  const usual = player.move * (1 + player.reads * (Math.abs(angle) / 0.8 - 1)); // 0.8 is a middling target
  for (let i = 0; i < count; i++) {
    const power = Math.exp(Math.log(spot.power) * player.reads + gauss() * player.power);
    const move = (player.move ? Math.sign(angle) * usual : spot.move) + gauss() * player.varies;
    const r = toss(room, power, move, { roamer: ROAMER, x: 0.12 * gauss(), ...options });
    if (r.in === id) tally.hit++;
    else if (r.goal === id) tally['aimed right, missed']++;
    else tally[r.goal === 'bin' || !r.goal ? 'taken for the bin' : 'taken for another target']++;
  }
  for (const k of Object.keys(tally)) if (k !== 'spot') tally[k] /= count;
  return tally;
}

// Throws meant for the bin, wherever it stands, that go to a hidden target instead.
export function stolen(room, player, count = 1500) {
  const { random, gauss } = dice(11);
  let gone = 0;
  for (let i = 0; i < count; i++) {
    const g = new Game({ random, room, grip: GRIP.hand });
    g.baskets = i % 25;
    g.setUp();
    const want = (2 * g.bin.x) / g.bin.z - (0.22 * g.wind * 0.9 ** 2) / g.bin.z;
    const far = Math.log(g.bin.z / 3.2);
    const power = Math.exp(far * player.reads + gauss() * player.power);
    const move = (want / AIM) * player.reads + gauss() * STRAIGHT;
    if (g.throw({ x: 0, y: 1.1 }, { vx: AIM * move * power * g.comfort, vy: power * g.comfort })) gone += g.ball.goal !== 'bin';
  }
  return gone / count;
}

if (process.argv[1] === import.meta.filename) {
  const pct = (v) => `${Math.round(v * 100)}%`;
  for (const room of ROOMS.filter((r) => !process.argv[2] || r.id === process.argv[2])) {
    for (const [name, player] of Object.entries(PLAYERS)) {
      console.log(`\n${room.name}, ${name}: ${pct(stolen(room, player))} of throws meant for the bin go elsewhere`);
      for (const [when, options] of [['first time', {}], ['once found', { found: room.targets.map((t) => t.id) }], ['found, 10 baskets in, wind 2', { found: room.targets.map((t) => t.id), baskets: 10, wind: 2 }]]) {
        console.log(`\n${room.name}, ${name}, ${when}`);
        console.table(Object.fromEntries(room.targets.map(({ id }) => {
          const { spot, ...t } = tryFor(room, id, player, options);
          return [id, { ...Object.fromEntries(Object.entries(t).map(([k, v]) => [k, pct(v)])), 'thumb move': spot ? spot.move.toFixed(1) : '-', 'least move': spot ? spot.least.toFixed(1) : '-', strength: spot ? spot.power.toFixed(1) : '-' }];
        })));
      }
    }
  }
}
