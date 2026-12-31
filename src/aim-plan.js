import { AIM, BIN, COMFORT, GRIP, Game, USUAL, perfectSpeed } from './toss-game.js';

// The aim test: throws at bins in nine places, read in two ways. Both readings of
// every throw are kept, so both can be judged on all of them, whichever one flew.
export const READERS = {
  thumb: { name: 'Now', of: (m) => m },
  whole: { name: 'New', of: (m) => m.whole },
};
export const WARMUPS = 5;
const DEPTHS = [['Near', 2.4], ['Middle', 3.2], ['Far', 4.3]];
const SIDES = [['left', -0.75], ['centre', 0], ['right', 0.75]];
export const SPOTS = DEPTHS.flatMap(([depth, z]) => SIDES.map(([side, x]) => ({ name: `${depth} ${side}`, x, z, wind: 0 })));

// Four rounds of nine. The two ways take turns as one, two, two, one, so getting
// used to the test, or tired of it, counts the same for both.
export function plan(random = Math.random) {
  const shuffled = () => {
    const list = [...SPOTS];
    for (let i = list.length - 1; i > 0; i--) {
      const k = Math.floor(random() * (i + 1));
      [list[i], list[k]] = [list[k], list[i]];
    }
    return list;
  };
  const [a, b] = random() < 0.5 ? ['thumb', 'whole'] : ['whole', 'thumb'];
  return [a, b, b, a].map((reader) => ({ reader, spots: shuffled() }));
}

const clamp = (v, most) => Math.max(-most, Math.min(most, v));
const middle = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];

// The player's usual strength, and which way they point when throwing straight.
export function fit(moves, reader) {
  const own = moves.map(READERS[reader].of);
  return { comfort: middle(own.map((m) => m.speed)), lean: clamp(middle(own.map((m) => m.aim * AIM)), 0.4) };
}

// The same from all the real throws, knowing where each was meant to go. Five
// warm-ups can be off by chance, which would favour one way of reading in every throw.
export function fitAll(throws, reader) {
  const own = throws.map((t) => ({ ...READERS[reader].of(t.move), t }));
  const meant = ({ start, spot }) => (perfectSpeed(start.y, { z: spot.z, y: BIN.height }) - USUAL) / GRIP.hand;
  return {
    comfort: Math.exp(middle(own.map((m) => Math.log(Math.max(1e-3, m.speed)) - meant(m.t)))),
    lean: middle(own.map((m) => m.aim * AIM - (2 * (m.t.spot.x - m.t.start.x)) / m.t.spot.z)),
  };
}

// Where a throw comes down through the height of the bin's rim, from its middle.
// help: how much the game corrects it. 0 shows the player's own aim.
export function landing(move, start, spot, style, help) {
  const g = new Game({ random: () => 0.5, typical: COMFORT.hand, grip: GRIP.hand });
  Object.assign(g, style, { help, targets: [], room: { ...g.room, solids: [] } });
  Object.assign(g.bin, { x: spot.x, z: spot.z });
  if (!g.throw(start, { vx: AIM * move.aim * move.speed, vy: move.speed })) return { weak: true, in: false };
  let at = null;
  while (g.ball && !g.ball.result) {
    const { y } = g.ball;
    g.update(1 / 240);
    if (!at && g.ball && y >= BIN.height && g.ball.y < BIN.height) at = { x: g.ball.x - spot.x, z: g.ball.z - spot.z };
  }
  return { ...at, in: g.ball?.result === 'in' };
}

// throws: { move, start, spot }. For each way of reading: how far
// throws come down from the bin's middle by themselves (metres, the middle one of
// all), how far of that is sideways or in depth, and how many go in with the game's usual help.
export function compare({ throws }) {
  return Object.fromEntries(Object.entries(READERS).map(([id, { of }]) => {
    const style = fitAll(throws, id);
    const bare = throws.map((t) => landing(of(t.move), t.start, t.spot, style, 0)).filter((l) => 'x' in l);
    const scored = throws.filter((t) => landing(of(t.move), t.start, t.spot, style, 0.6).in).length;
    const typical = (v) => (v.length ? middle(v) : NaN);
    return [id, { off: typical(bare.map((l) => Math.hypot(l.x, l.z))), side: typical(bare.map((l) => Math.abs(l.x))), depth: typical(bare.map((l) => Math.abs(l.z))), in: scored, of: throws.length }];
  }));
}

// Throws in which one way is nearer than the other. It takes most of them to be sure.
export function verdict({ throws }) {
  const styles = { thumb: fitAll(throws, 'thumb'), whole: fitAll(throws, 'whole') };
  let better = 0, worse = 0;
  for (const t of throws) {
    const [now, next] = ['thumb', 'whole'].map((id) => landing(READERS[id].of(t.move), t.start, t.spot, styles[id], 0));
    if (!('x' in now) || !('x' in next)) continue;
    const gain = Math.hypot(now.x, now.z) - Math.hypot(next.x, next.z);
    if (Math.abs(gain) < 0.05) continue; // as good as the same
    gain > 0 ? better++ : worse++;
  }
  // The chance of a split at least this uneven if both were as good (sign test).
  const n = better + worse;
  let term = 1, tail = 0, all = 0;
  for (let k = 0; k <= n; k++) {
    if (k <= Math.min(better, worse)) tail += term;
    all += term;
    term = (term * (n - k)) / (k + 1);
  }
  return { better, worse, sure: n > 0 && Math.min(1, (2 * tail) / all) < 0.05 };
}
