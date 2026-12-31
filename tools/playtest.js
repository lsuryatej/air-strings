// Plays Air Toss thousands of times with players of different skill, to show
// how hard each stage is.   node tools/playtest.js
import { GRIP, Game } from '../src/toss-game.js';

// power, aim: how much a player's flick varies from what they meant (standard
// deviation). reads: how much of the distance and wind they correct for.
export const PLAYERS = {
  'first-timer': { power: 0.24, aim: 0.16, reads: 0.3 },
  'as recorded': { power: 0.31, aim: 0.16, reads: 0.6 }, // the spread in real pinch throws
  casual: { power: 0.16, aim: 0.1, reads: 0.6 },
  practised: { power: 0.09, aim: 0.06, reads: 0.9 },
};

const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

// The flick that would score, found by trying a grid on a copy of the round.
function ideal(g, start) {
  const key = [g.bin.x, g.bin.z, g.wind, g.assist].map((v) => v.toFixed(2)).join();
  if (ideal.cache.has(key)) return ideal.cache.get(key);
  let best = null;
  for (let p = 0.4; p <= 2.4; p += 0.2) {
    for (let a = -0.8; a <= 0.8; a += 0.16) {
      const miss = distance(g, start, p, a);
      if (!best || miss < best.miss) best = { p, a, miss };
    }
  }
  ideal.cache.set(key, best);
  return best;
}
ideal.cache = new Map();

function distance(g, start, p, a) {
  const t = new Game({ random: () => 0.5, grip: GRIP.hand });
  Object.assign(t, { bin: g.bin, targets: [], wind: g.wind, baskets: g.baskets, slump: g.slump });
  t.throw(start, { vx: a * p * t.comfort, vy: p * t.comfort });
  if (!t.ball) return 9;
  while (t.ball && !t.ball.result) {
    const y = t.ball.y;
    t.update(1 / 120);
    if (!t.ball) break;
    if (y >= 0.62 && t.ball.y < 0.62) return Math.hypot(t.ball.x - g.bin.x, t.ball.z - g.bin.z);
  }
  return 9;
}

export function playtest(skill, count = 250) {
  const start = { x: 0, y: 1.1 };
  const stages = {};
  const runs = [];
  for (let r = 0; r < count; r++) {
    const g = new Game({ grip: GRIP.hand });
    let throws = 0;
    let firstMisses = 0;
    while (!g.over && throws < 200) {
      const n = g.baskets;
      const want = ideal(g, start);
      const p = (1 + (want.p - 1) * skill.reads) * Math.exp(gauss() * skill.power);
      const a = want.a * skill.reads + gauss() * skill.aim;
      if (!g.throw(start, { vx: a * p * g.comfort, vy: p * g.comfort })) continue;
      while (g.ball) g.update(1 / 60);
      const tally = (stages[Math.floor(n / 4) * 4] ??= [0, 0]);
      tally[0] += g.baskets > n;
      tally[1]++;
      if (++throws === 3) firstMisses = 3 - g.sheets;
    }
    runs.push({ score: g.score, baskets: g.baskets, throws, bad: firstMisses === 3 });
  }
  const mid = (key, q = 0.5) => runs.map((r) => r[key]).sort((a, b) => a - b)[Math.floor(q * (count - 1))];
  return {
    baskets: mid('baskets'),
    good: mid('baskets', 0.9),
    score: mid('score'),
    throws: mid('throws'),
    outInThree: runs.filter((r) => r.bad).length / count,
    rate: Object.fromEntries(Object.entries(stages).map(([k, [h, n]]) => [k, h / n])),
  };
}

if (process.argv[1] === import.meta.filename) {
  for (const [name, skill] of Object.entries(PLAYERS)) {
    const r = playtest(skill);
    console.log(`${name}: ${r.baskets} baskets in ${r.throws} throws (score ${r.score}); a good run ${r.good}; out in three throws ${(100 * r.outInThree).toFixed(1)}%`);
    console.log('  hit rate from basket', Object.entries(r.rate).map(([k, v]) => `${k}: ${Math.round(v * 100)}%`).join('  '));
  }
}
