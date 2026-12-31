import test from 'node:test';
import assert from 'node:assert/strict';
import { PAPERS, owned } from '../src/papers.js';
import { WALLS } from '../src/walls.js';
import { Game, flick } from '../src/toss-game.js';
import { ROOMS } from '../src/rooms.js';
import { BINS } from '../src/bins.js';
import { FEATS } from '../src/feats.js';
import { POWERS } from '../src/powers.js';
import { THROWS, resultText, throwsFor } from '../src/daily.js';

const HAND = { x: 0, y: 1.1 };
function play(vy, { vx = 0, wind = 0, z = 3.2, x = 0, baskets = 0 } = {}) {
  let result = null;
  const g = new Game({ random: () => 0.5, emit: (e) => ['in', 'miss'].includes(e.type) && (result ??= e) });
  g.baskets = baskets;
  Object.assign(g.bin, { x, z });
  g.wind = wind;
  if (!g.throw(HAND, { vx, vy })) return 'weak';
  for (let i = 0; i < 600 && g.ball; i++) g.update(1 / 60);
  assert.equal(g.ball, null, 'the round ends');
  return result.type === 'in' ? 'in' : result.why;
}
// Share of flick speeds that score.
const window = (o) => { let n = 0; for (let v = 0.4; v < 4; v += 0.05) n += play(v, o) === 'in'; return n; };

test('a fair flick scores, weak ones do not throw, wild ones miss', () => {
  assert.equal(play(1.75), 'in');
  assert.equal(play(0.1), 'weak');
  assert.equal(play(4.5), 'Too hard');
});
test('near and far bins can be hit, even with the least help', () => {
  for (const z of [2.1, 3.2, 4.9]) assert.ok(window({ z, baskets: 40 }) >= 3, `z ${z}`);
});
test('strong wind needs correcting, and can be corrected', () => {
  const o = { z: 4.4, baskets: 30, wind: 5 };
  let best = 0;
  for (let vx = -3; vx <= 0; vx += 0.1) best = Math.max(best, window({ ...o, vx }));
  assert.ok(best > window(o));
});
test('a run ends after three misses and two in a row bring an easy throw', () => {
  const seen = [];
  const g = new Game({ random: () => 0.9, emit: (e) => seen.push(e.type) });
  g.baskets = 20;
  g.setUp();
  assert.ok(g.wind > 0 && g.bin.z > 3.2);
  for (let i = 1; i <= 3; i++) {
    assert.ok(g.throw(HAND, { vx: 9, vy: 9 }));
    while (g.ball) g.update(1 / 60);
    if (i === 2) assert.deepEqual([g.wind, g.bin.x, g.bin.z], [0, 0, 3.2]);
  }
  assert.ok(g.over && seen.includes('over'));
  assert.equal(g.throw(HAND, { vx: 0, vy: 2 }), false);
  g.newRun();
  assert.ok(g.throw(HAND, { vx: 0, vy: 2 }));
});
test('flick finds the fastest upward move before release', () => {
  const h = [0.5, 0.5, 0.48, 0.42, 0.36, 0.35].map((y, i) => ({ t: i * 33, x: 0.5, y }));
  assert.ok(Math.abs(flick(h, 165).vy - 0.06 / 0.033) < 0.01);
  assert.equal(flick(h, 900).vy, 0);
});
test('warm-up learns which way a player points when aiming straight', () => {
  const g = new Game({ random: () => 0.5, typical: 0.25 });
  g.startWarmup();
  for (const aim of [0.2, 0.3, 0.9]) {
    assert.ok(g.throw(HAND, { vx: 0.25 * aim, vy: 0.25 }));
    while (g.ball) g.update(1 / 60);
  }
  assert.ok(Math.abs(g.lean - 0.3) < 1e-9);
  g.throw(HAND, { vx: 0.25 * 0.3, vy: 0.25 });
  assert.ok(Math.abs(g.ball.vx) < 1e-9);
});
test('warm-up learns strength, so gentle and strong throwers play alike', () => {
  for (const natural of [0.8, 1.75, 4]) {
    const seen = [];
    const g = new Game({ random: () => 0.5, emit: (e) => seen.push(e.type) });
    g.startWarmup();
    for (const k of [1.1, 0.9, 1]) {
      assert.ok(g.throw(HAND, { vx: 0, vy: natural * k }));
      while (g.ball) g.update(1 / 60);
    }
    assert.ok(seen.includes('calibrated'));
    assert.ok(Math.abs(g.comfort - natural) < 1e-9);
    assert.equal(g.score, 0);
    for (let i = 1; i <= 2; i++) {
      g.throw(HAND, { vx: 0, vy: natural });
      while (g.ball) g.update(1 / 60);
      assert.equal(g.baskets, i, 'the first real throws suit a natural flick');
    }
  }
});

// Throws with a power and aim, in a room with nothing found unless said.
function toss(power, aim, { found = [], paper = {}, roamer = -5, room = ROOMS[0], warm = false, setup = () => {} } = {}) {
  const events = [];
  const g = new Game({ random: () => 0.5, found, room, emit: (e) => events.push(e) });
  if (warm) g.startWarmup();
  g.targets.find((t) => t.drift).x = roamer;
  g.paper = paper;
  setup(g);
  assert.ok(g.throw(HAND, { vx: aim * power * g.comfort, vy: power * g.comfort }));
  for (let i = 0; i < 600 && g.ball; i++) g.update(1 / 60);
  assert.equal(g.ball, null, 'the round ends');
  return { g, end: events.find((e) => ['in', 'miss'].includes(e.type)) };
}
const everyThrow = function* () {
  for (let p = 0.6; p < 3.2; p += 0.1) for (let a = -1; a <= 1; a += 0.05) yield [p, a];
};
test('every hidden target in every room can be found, and only the first hit is a find', () => {
  for (const room of ROOMS) {
    const left = new Map(room.targets.map((t) => [t.id, null]));
    for (const [p, a] of everyThrow()) {
      const { end } = toss(p, a, { room, roamer: -1 });
      if (end.id && !end.trick && !left.get(end.id)) left.set(end.id, [p, a, end]);
    }
    for (const [id, hit] of left) {
      assert.ok(hit, `${id} can be hit`);
      assert.ok(hit[2].isNew && hit[2].points === room.targets.find((t) => t.id === id).points);
    }
    const first = room.targets[0].id;
    const { g, end } = toss(...left.get(first).slice(0, 2), { room, found: [first] });
    assert.ok(!end.isNew);
    assert.deepEqual(g.found, [first]);
  }
});
test('throws near the bin, and warm-up throws, are never pulled to a hidden target', () => {
  for (const room of ROOMS) {
    for (const [p, a] of everyThrow()) {
      if (Math.abs(a) <= 0.18 && p < 1.5) assert.equal(toss(p, a, { room }).end.id, undefined, `${room.id} ${p} ${a}`);
    }
  }
  for (const a of [-0.9, 0.9]) assert.equal(toss(1.2, a, { warm: true }).end.id, undefined);
});
test('leaning into the wind still aims at the bin', () => {
  const windy = (g) => Object.assign(g, { baskets: 30, wind: 5 });
  const hit = (a) => toss(1, a, { setup: windy }).end;
  let scored = 0;
  for (let a = -0.6; a < 0; a += 0.02) scored += hit(a).type === 'in' && !hit(a).id;
  assert.ok(scored >= 3);
});
test('balls play differently: wind, extra points and a bounce off the floor', () => {
  const drift = (paper) => {
    const g = new Game({ random: () => 0.5 });
    Object.assign(g, { wind: 4, paper });
    g.throw(HAND, { vx: 0, vy: g.comfort });
    for (let i = 0; i < 20; i++) g.update(1 / 60);
    return g.ball.x;
  };
  assert.ok(drift({ wind: 0.5 }) < drift({}) && drift({}) < drift({ wind: 1.6 }));
  const rattled = [...everyThrow()].map(([p, a]) => toss(p, a).end).find((e) => e.trick === 'rim' && !e.id && !e.centre);
  assert.equal(rattled.points, 2);
  assert.equal(toss(1, 0, { paper: { extra: 1 } }).g.score, toss(1, 0).g.score + 1);
  const hard = (g) => (g.baskets = 30);
  let bounced = 0;
  for (let p = 0.4; p < 1; p += 0.01) bounced += toss(p, 0, { setup: hard, paper: { bounce: 1 } }).end.type === 'in' && toss(p, 0, { setup: hard }).end.type === 'miss';
  assert.ok(bounced > 0);
});
test('each hidden target unlocks one ball, and finding all unlocks the last', () => {
  const has = (progress) => PAPERS.filter((p) => owned(p, progress)).map((p) => p.id);
  assert.deepEqual(has({ total: 0, found: [] }), ['notepad']);
  assert.equal(new Set(PAPERS.map((p) => p.id)).size, PAPERS.length);
  const all = ROOMS.flatMap((r) => r.targets.map((t) => t.id));
  assert.equal(new Set(all).size, all.length);
  for (const id of all) assert.equal(has({ total: 0, found: [id] }).length, 2, id);
  for (const r of ROOMS) assert.equal(has({ total: 0, found: r.targets.map((t) => t.id) }).length, r.targets.length + 2);
  assert.equal(has({ total: 120, found: all }).length, PAPERS.filter((p) => !p.feat && !(p.at > 120)).length);
  assert.deepEqual(WALLS.filter((w) => owned(w, { total: 30, found: [] })).map((w) => w.id), ['sage', 'stripes', 'squares']);
});
test('the second collection: every item has one way to win it, and starts from where a finished player is', () => {
  const things = [...PAPERS, ...WALLS, ...BINS];
  for (const list of [PAPERS, WALLS, BINS]) assert.equal(new Set(list.map((p) => p.id)).size, list.length);
  for (const p of things) assert.equal(['at', 'find', 'all', 'feat'].filter((k) => k in p).length, 1, p.id);
  for (const f of FEATS) assert.equal(things.filter((p) => p.feat === f.id).length, 1, f.id);
  const steps = things.map((p) => p.at).filter((n) => n > 120).sort((a, b) => a - b);
  assert.equal(new Set(steps).size, steps.length, 'never two at once');
  const later = things.filter((p) => p.at > 120);
  const now = { total: 900, head: 780, found: [], feats: [] };
  assert.deepEqual(later.filter((p) => owned(p, now)), []);
  assert.equal(later.filter((p) => owned(p, { ...now, total: 900 + 480 })).length, later.length);
  assert.ok(things.filter((p) => p.at <= 120).every((p) => owned(p, now)));
});

// A game with power-ups running, or one hanging in the room.
function powered({ powers = {}, tag = null, paper = {}, baskets = 0, wind = 0, random = () => 0.5 } = {}) {
  const seen = [];
  const g = new Game({ random, emit: (e) => seen.push(e) });
  g.baskets = baskets;
  Object.assign(g, { powers, paper });
  g.setUp();
  if (tag) g.tag = { x: 0, y: 1.6, z: 0.4, stay: 1, id: tag }; // right in front of the hand
  g.wind = wind;
  const go = (p, a = 0) => {
    seen.length = 0;
    assert.ok(g.throw(HAND, { vx: a * p * g.comfort, vy: p * g.comfort }));
    while (g.ball) g.update(1 / 60);
    return seen.find((e) => ['in', 'miss'].includes(e.type));
  };
  return { g, go, seen };
}
test('each power-up is caught by a good throw, and works from the next one', () => {
  for (const { id, throws } of POWERS) {
    const { g, go, seen } = powered({ tag: id });
    go(1);
    assert.ok(seen.some((e) => e.type === 'catch' && e.id === id) && seen.some((e) => e.type === 'power'), id);
    assert.equal(g.tag, null);
    if (id === 'sheet') {
      assert.equal(g.sheets, 4);
      continue;
    }
    assert.equal(g.powers[id], throws ?? 1);
    for (let i = 0; i < (throws ?? 0); i++) go(1);
    assert.equal(id in g.powers, id === 'net', `${id} runs out, unless it waits for a miss`);
  }
});
test('power-ups do what they say', () => {
  // Throws that vary about as much as recorded ones, at bins that move about.
  const share = (powers, o = {}) => {
    let n = 0;
    for (const z of [2.6, 3.2, 4.2]) for (let p = 0.65; p < 1.5; p += 0.05) for (let a = -0.3; a <= 0.3; a += 0.1) {
      const { g, go } = powered({ powers: { ...powers }, baskets: 14, ...o });
      Object.assign(g.bin, { x: 0, z });
      n += go(p, a).type === 'in';
    }
    return n;
  };
  const plain = share({});
  for (const id of ['wide', 'magnet', 'spring']) assert.ok(share({ [id]: 1 }) > plain * 1.15, `${id}: ${share({ [id]: 1 })} against ${plain}`);
  assert.ok(share({}, { paper: { pull: 1.2 } }) > plain);
  assert.equal(powered({ powers: { double: 1 } }).go(1).points, 2 * powered().go(1).points);
  const calm = powered({ powers: { calm: 2 }, baskets: 20, random: () => 0.9 });
  assert.equal(calm.g.wind, 0);
  const { g, go } = powered({ powers: { net: 1 } });
  assert.ok(go(9, 1).saved && g.sheets === 3 && !g.powers.net);
  assert.ok(!go(9, 1).saved && g.sheets === 2);
});
test('an extra sheet caught on the last throw saves the run', () => {
  const { g, go } = powered({ tag: 'sheet' });
  g.sheets = 1;
  assert.equal(go(2.6).type, 'miss');
  assert.ok(!g.over && g.sheets === 1);
  go(9, 1);
  assert.ok(g.over);
});
test('power-ups hang where throws at the bin pass, and never in the daily throws or the warm-up', () => {
  let s = 1;
  const random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  let shown = 0, caught = 0;
  const kinds = new Set();
  for (let run = 0; run < 300; run++) {
    const g = new Game({ random, emit: (e) => e.type === 'catch' && caught++ });
    g.baskets = 5 + (run % 20);
    for (let i = 0; i < 12 && !g.over; i++) {
      g.setUp();
      g.sheets = 2;
      g.wind = 0;
      if (g.tag) shown++, kinds.add(g.tag.id);
      g.throw(HAND, { vx: 2 * (g.bin.x / g.bin.z) * g.comfort, vy: g.comfort * Math.exp((g.bin.z - 3.2) * 0.25) });
      while (g.ball && !g.ball.result) g.update(1 / 60);
      if (g.ball) g.ball = null;
    }
  }
  assert.equal(kinds.size, POWERS.length);
  assert.ok(caught / shown > 0.8, `${caught} of ${shown}`);
  const g = new Game({ random });
  g.newRun(throwsFor('2026-12-30'));
  g.baskets = 20;
  g.powers = {};
  g.setUp();
  assert.equal(g.tag, null);
  assert.deepEqual(g.traits, {});
});
test('a ball drops through the hoop, and can go in off its backboard', () => {
  const room = ROOMS.find((r) => r.id === 'garage');
  const ends = [...everyThrow()].map(([p, a]) => toss(p, a, { room, found: ['hoop'] }));
  const scored = ends.filter(({ end }) => end.id === 'hoop');
  assert.ok(scored.length > 5);
  const banked = scored.find(({ end }) => end.trick === 'board');
  assert.equal(banked?.end.points, 4);
  const g = new Game({ random: () => 0.5, room });
  const spot = [...everyThrow()].find(([p, a]) => toss(p, a, { room }).end.id === 'hoop');
  g.throw(HAND, { vx: spot[1] * spot[0] * g.comfort, vy: spot[0] * g.comfort });
  let ball;
  while (g.ball) (ball = g.ball), g.update(1 / 60);
  assert.ok(ball.fell && ball.y < 0.3, 'it ends on the floor');
});
test('a floating ball lands where a plain one does, only later', () => {
  const end = (paper) => {
    const { g } = powered({ paper });
    g.throw(HAND, { vx: 0, vy: g.comfort * 1.1 });
    let t = 0;
    while (!g.ball.result) g.update(1 / 240), t++;
    return { ...g.ball, t };
  };
  const plain = end({}), moon = end({ float: 0.45 });
  assert.ok(Math.hypot(plain.x - moon.x, plain.z - moon.z) < 0.03 && moon.t > plain.t * 1.3);
});
test('lucky, dead centre and trick balls score their extra', () => {
  assert.equal(powered({ paper: { lucky: 3 }, random: () => 0.2 }).go(1).points, powered({ random: () => 0.2 }).go(1).points + 3);
  assert.equal(powered({ paper: { lucky: 3 } }).go(1).points, powered().go(1).points);
  const centred = powered({ paper: { centre: 1 } }).go(1);
  assert.equal(centred.points, centred.centre ? 3 : 1);
});
test('challenges notice what they ask for', () => {
  const done = (id, e, game, saved = {}) => FEATS.find((f) => f.id === id).done(e, { powers: {}, wind: 0, score: 0, hits: new Set(), room: ROOMS[0], centres: 0, ...game }, saved);
  assert.ok(done('twins', {}, { centres: 2 }) && !done('twins', {}, { centres: 1 }));
  assert.ok(done('powers', {}, {}, { powers: POWERS.map((p) => p.id) }) && !done('powers', {}, {}, { powers: ['wide'] }));
  assert.ok(done('five', {}, { daily: [1, 2], marks: ['in', 'find'] }) && !done('five', {}, { daily: [1, 2], marks: ['in'] }) && !done('five', {}, { daily: [1, 2], marks: ['miss', 'in'] }));
  assert.ok(done('night', {}, { room: ROOMS[1], score: 15 }) && !done('night', {}, { score: 15 }));
  assert.ok(done('gale', {}, { wind: -2.6 }) && !done('gale', {}, { wind: 2.5 }));
});
test('daily throws are the same for everyone, fair, and end after five', () => {
  assert.deepEqual(throwsFor('2026-12-30'), throwsFor('2026-12-30'));
  assert.notDeepEqual(throwsFor('2026-12-30'), throwsFor('2026-12-31'));
  for (let d = 1; d < 29; d++) {
    for (const t of throwsFor(`2027-02-${d}`)) {
      assert.ok(t.z >= 2.1 && t.z <= 4.9 && Math.abs(t.x) <= 0.8 && Math.abs(t.wind) <= 5);
    }
  }
  const g = new Game({ best: 3 });
  g.paper = { extra: 1 };
  g.newRun(throwsFor('2026-12-30'));
  for (let i = 0; i < THROWS; i++) {
    assert.ok(!g.over && g.bin.z === g.daily[i].z && g.wind === g.daily[i].wind);
    g.throw(HAND, { vx: 0, vy: i ? 9 : g.comfort });
    while (g.ball) g.update(1 / 60);
  }
  assert.ok(g.over && g.marks.length === THROWS && g.best === 3);
  assert.equal(g.marks[0] === 'in' ? g.score : 1, 1, 'special balls score nothing extra');
  assert.equal(resultText('2026-12-30', 1, ['in', 'miss', 'centre', 'find', 'miss'], 'x', 'by hand'), 'Air Toss by hand, 30 December: 1 point\n● ○ ◎ ◆ ○\nx');
  g.newRun();
  assert.equal(g.daily, null);
});
