import { BINS, bin } from './bins.js';
import { Coach } from './coach.js';
import { View } from './draw.js';
import { Grip } from './grip.js';
import { THROWS, dayOf, resultText, throwsFor } from './daily.js';
import { FEATS, feat } from './feats.js';
import { LEVELS, Pace, isEarly } from './pace.js';
import { PAPERS, homeOf, owned, paper } from './papers.js';
import { power } from './powers.js';
import { GOALS, ROOMS, room } from './rooms.js';
import { AIM, COMFORT, GRIP, Game, SHEETS, WARMUP_THROWS, flick, place } from './toss-game.js';
import { Scene, portraits } from './toss-scene.js';
import { Sounds } from './toss-sound.js';
import { WALLS, tile, wall } from './walls.js';
import { cameraProblem, runCamera } from './tracker.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const video = document.createElement('video');
video.playsInline = true;
video.muted = true;

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
// style: { hand, mouse }, each { comfort, lean } from the warm-up. best: the same,
// because the mouse is easier. total: baskets over all runs. head: how many of those
// came before the second collection. found: hidden targets hit. feats: challenges
// done. powers: kinds of power-up caught. paper, wall, bin: the ones in use.
// goals: those done, which open the office. daily: { day, hand, mouse }, each { score, marks }.
// Kept under the game's first name, so nobody loses their scores.
const saved = read('paper-toss-2', { power: 1, total: 0 });
saved.style ??= {};
saved.found ??= [];
saved.goals ??= [];
saved.feats ??= [];
saved.powers ??= [];
const isNews = saved.head === undefined && saved.total > 0; // played before the second collection
saved.head ??= Math.max(0, saved.total - 120);
// Scores used to be kept together. A best made both ways is most likely the mouse's.
const usual = saved.style.hand && !saved.style.mouse ? 'hand' : 'mouse';
if (typeof saved.best !== 'object') saved.best = { hand: 0, mouse: 0, [usual]: saved.best ?? 0 };
if (saved.daily?.marks) saved.daily = { day: saved.daily.day, [usual]: { score: saved.daily.score, marks: saved.daily.marks } };
if (typeof saved.paper === 'number') saved.paper = ['notepad', 'newspaper', 'blueprint', 'gold'][saved.paper]; // how it used to be saved
delete saved.comfort; // measured in older ways
delete saved.fit;
const unlocked = (p) => owned(p, saved);
const roomIsOpen = (r) => !r.locked || GOALS.every((g) => saved.goals.includes(g.id));
const PRIZES = [...PAPERS.map((ball) => ({ ball })), ...WALLS.map((w) => ({ wall: w })), ...BINS.map((b) => ({ bin: b })), ...ROOMS.map((r) => ({ room: r }))];
const isOpen = (p) => (p.room ? roomIsOpen(p.room) : unlocked(p.ball ?? p.wall ?? p.bin));
if (!roomIsOpen(room(saved.room))) delete saved.room;
const save = () => {
  try {
    localStorage.setItem('paper-toss-2', JSON.stringify(saved));
  } catch {
    // Blocked by the browser. The game works, but forgets.
  }
};

function status(text, { error = false, share } = {}) {
  $('status').textContent = text;
  $('status').classList.toggle('error', error);
  $('loading').hidden = share === undefined;
  if (share !== undefined) $('loading').value = share;
}

const isPhone = matchMedia('(pointer: coarse)').matches;
const pace = new Pace();
const scene = (() => {
  try {
    return new Scene($('scene'));
  } catch (err) {
    $('intro').classList.add('broken');
    status('This browser cannot draw the 3D room. Turn on hardware acceleration in its settings, or try another browser.', { error: true });
    throw err;
  }
})();
$('scene').addEventListener('webglcontextlost', () => say('The picture stopped. If it does not come back, reload the page.', Infinity));
$('scene').addEventListener('webglcontextrestored', () => (message.until = 0));
scene.setDetail(LEVELS[pace.level]);
const lens = new View($('lens'));
const demo = new Coach($('demo'), [...$('steps').children]);
const reminder = new Coach($('coach'));
document.fonts.load('700 640px Outfit', '0').then(() => {
  const n = scene.shown;
  scene.shown = undefined;
  scene.setNumber(n);
}, () => {});

let sounds = null;
let input = null; // 'hand' or 'mouse' once playing
let ratio = 9 / 16;
let held = null; // the paper in your hand
let message = { text: '', until: 0 };
let last = 0;
let game = new Game(); // plays by itself behind the title
let nextDemo = 900;
let readyAt = 0; // a new run waits this long, so a leftover movement does not start it
const grip = new Grip({ onRelease: (move) => held && release(move ? { vx: AIM * move.aim * move.speed, vy: move.speed } : { vx: 0, vy: 0 }) });

function say(text, ms = 1700) {
  message = { text, until: performance.now() + ms };
}

function onGame(e) {
  if (e.type === 'in') {
    sounds.score(Math.max(1, e.streak));
    scene.hit(e.id, 1.6);
    if (game.warmup && !e.isNew) return say(game.warmup.length < WARMUP_THROWS ? 'In! Nice throw' : 'In! Now I know your throw', 1200);
    scene.setNumber(game.score);
    const trick = { furniture: 'Off the furniture', floor: 'Off the floor', board: 'Off the backboard', rim: 'Off the rim' }[e.trick];
    if (trick) say(`${trick}${e.id ? ` into the ${e.name}` : ' and in'}! +${e.points}`, 2400);
    else if (e.id) say(`${e.name[0].toUpperCase()}${e.name.slice(1)}, +${e.points}`);
    else say(e.luck ? `Lucky! +${e.points}` : e.centre ? `Dead centre, +${e.points}` : `${e.streak > 1 ? `${e.streak} in a row` : 'In!'}${e.points > 1 ? `, +${e.points}` : ''}`);
    const had = PRIZES.filter(isOpen);
    if (!game.warmup) saved.total++;
    if (!game.warmup && !game.daily) {
      for (const g of GOALS) {
        if (saved.goals.includes(g.id) || !g.done(e, game)) continue;
        saved.goals.push(g.id);
        const left = GOALS.length - saved.goals.length;
        if (left) say(`Done: ${g.name.toLowerCase()}! ${left} more to open a new room`, 3200);
      }
    }
    if (!game.warmup) {
      for (const f of FEATS) if (!saved.feats.includes(f.id) && Boolean(f.daily) === Boolean(game.daily) && f.done(e, game, saved)) saved.feats.push(f.id);
    }
    saved.best[input] = game.best;
    saved.found = game.found;
    save();
    const won = PRIZES.filter((p) => isOpen(p) && !had.includes(p));
    prizes.push(...won.map((p) => ({ ...p, from: p.ball?.find && p.ball.find === e.id ? e : null })));
    if (!showing) nextPrize();
  } else if (e.type === 'miss') {
    if (game.warmup) say(`${e.why}, but that still helps`, 1200);
    else if (game.daily) say(e.why);
    else if (e.saved) say(`${e.why}, but the net caught it`, 2000);
    else say(game.slump === 2 && e.sheets ? `${e.why}. Here's an easier one` : e.why, 2000);
  } else if (e.type === 'catch') {
    sounds.catch();
    scene.popTag();
    if (!saved.powers.includes(e.id)) saved.powers.push(e.id);
    save();
  } else if (e.type === 'power') say(`${power(e.id).name}! ${power(e.id).note}`, 3000);
  else if (e.type === 'over') finish();
  else if (e.type === 'rim') {
    sounds.rim();
    scene.hit(e.id, 2.4);
  } else if (e.type === 'bounce') sounds.bounce();
  else if (e.type === 'calibrated') {
    saved.style[input] = { comfort: e.comfort, lean: e.lean };
    save();
    say('Got it. The game now fits your throw.', 2600);
  }
}

function usePaper(id) {
  saved.paper = paper(id).id;
  save();
  scene.setPaper(saved.paper);
  game.paper = paper(id);
  drawShelf();
}

function useWall(id) {
  saved.wall = wall(id).id;
  save();
  scene.setWall(saved.wall);
  drawShelf();
}

function useBin(id) {
  saved.bin = bin(id).id;
  save();
  scene.setBin(saved.bin);
  drawShelf();
}

// The daily throws are always in the study, so everyone has the same room.
function enter(r) {
  scene.setRoom(r);
  game.enter(r);
}

const today = () => dayOf(new Date());
const dailyBest = () => (saved.daily?.day === today() && saved.daily[input]) || null;
const HOW = { hand: 'by hand', mouse: isPhone ? 'by swiping' : 'with the mouse' };
function drawGames() {
  if ($('games').hidden) return;
  const learning = Boolean(game.warmup);
  $('rooms').replaceChildren(...ROOMS.map((r) => {
    const el = document.createElement('button');
    el.disabled = learning || !roomIsOpen(r);
    el.textContent = r.name;
    el.setAttribute('aria-pressed', String(!game.daily && r.id === game.room.id));
    el.onclick = () => {
      saved.room = r.id;
      save();
      openPanel(null);
      newRun();
    };
    return el;
  }));
  const open = ROOMS.every(roomIsOpen);
  $('goals').hidden = open;
  $('goal-list').replaceChildren(...GOALS.map((g) => {
    const el = document.createElement('li');
    const done = saved.goals.includes(g.id);
    el.className = done ? 'done' : '';
    el.append(g.name, Object.assign(document.createElement('span'), { className: 'unseen', textContent: done ? ', done' : ', not done yet' }));
    return el;
  }));
  const best = dailyBest();
  $('daily-best').textContent = learning ? 'Finish your warm-up throws first.' : best ? `Your best today ${HOW[input]}: ${best.score}. New throws tomorrow.` : `You have not played today ${HOW[input]} yet.`;
  $('daily').disabled = learning;
  $('daily').textContent = best ? 'Play them again' : "Play today's throws";
}

// Everything you can choose from. Hidden targets stay a secret until one is hit.
// Pictures are made when a tab is first opened.
const pictures = {};
const TABS = {
  balls: { list: PAPERS, one: paper, draw: () => portraits({ balls: PAPERS }), key: 'paper', use: usePaper },
  walls: { list: WALLS, one: wall, draw: () => WALLS.map((w) => tile(w, document.createElement('canvas')).toDataURL()), key: 'wall', use: useWall },
  bins: { list: BINS, one: bin, draw: () => portraits({ bins: BINS }), key: 'bin', use: useBin },
};
let tab = 'balls';
function choice(p, src, chosen, use) {
  const el = document.createElement('button');
  const label = document.createElement('span');
  const left = p.at - (saved.total - saved.head);
  el.disabled = !unlocked(p);
  label.textContent = !el.disabled ? p.name : p.at ? `${left} more ${left === 1 ? 'basket' : 'baskets'}` : p.feat ? feat(p.feat).name : 'Still hidden';
  el.append(Object.assign(new Image(), { src, alt: '' }), label);
  el.setAttribute('aria-pressed', String(p.id === chosen));
  el.onclick = () => {
    use();
    sounds.crumple();
  };
  return el;
}
for (const b of document.querySelectorAll('[data-tab]')) {
  b.onclick = () => {
    tab = b.dataset.tab;
    drawShelf();
  };
}
function drawShelf() {
  if ($('collection').hidden) return;
  // A room's balls are listed once something in it has been found.
  const known = (r) => r.targets.some((t) => saved.found.includes(t.id));
  const { list, one, draw, key, use } = TABS[tab];
  const shown = list.filter((p) => !homeOf(p) || known(homeOf(p)));
  const made = (pictures[tab] ??= draw());
  for (const b of document.querySelectorAll('[data-tab]')) {
    const all = TABS[b.dataset.tab].list;
    b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
    b.querySelector('span').textContent = `${all.filter(unlocked).length} of ${all.length}`;
  }
  $('shelf').className = tab;
  // What you have comes first, then what is nearest.
  const order = [...shown.filter(unlocked), ...shown.filter((p) => !unlocked(p)).sort((a, b) => (a.at ?? 1e4) - (b.at ?? 1e4))];
  $('shelf').replaceChildren(...order.map((p) => choice(p, made[list.indexOf(p)], one(saved[key]).id, () => use(p.id))));
  const chosen = one(saved[key]);
  $('about-picture').src = made[list.indexOf(chosen)];
  $('about-name').textContent = chosen.name;
  $('about-note').textContent = tab === 'balls' ? chosen.note ?? 'Flies like plain paper.' : 'Only for looks.';
  $('hunt').hidden = tab !== 'balls';
  $('hunt').textContent = ROOMS.every((r) => r.targets.every((t) => saved.found.includes(t.id))) ? 'You have found every hidden target.' : ROOMS.filter(known).map((r) => {
    const n = r.targets.filter((t) => saved.found.includes(t.id)).length;
    return `${r.name}: ${n} of ${r.targets.length} hidden targets found.`;
  }).join(' ');
}

// New balls are shown one at a time, over the room.
const prizes = [];
let showing = null;
function nextPrize() {
  showing = prizes.shift();
  if (!showing) return;
  const { ball, wall: paperRoll, bin: newBin, room: opened, from } = showing;
  const item = ball ?? paperRoll ?? newBin ?? opened;
  const kind = ball ? 'ball' : newBin ? 'bin' : 'wallpaper';
  message.until = 0;
  sounds.unlock();
  if (ball) usePaper(ball.id);
  else if (paperRoll) useWall(paperRoll.id);
  else if (newBin) useBin(newBin.id);
  scene.celebrate(showing, from?.id);
  $('win-line').textContent = opened ? 'All three goals done. New room unlocked!' : from ? `You hit the ${from.name}. New ball unlocked!` : ball?.all ? `You found every hidden target in the ${homeOf(ball).name.toLowerCase()}!` : item.feat ? `${feat(item.feat).name}. New ${kind} unlocked!` : `${saved.total} baskets thrown. New ${kind} unlocked!`;
  $('win-name').setAttribute('aria-label', item.name);
  let i = 0;
  $('win-name').replaceChildren(...item.name.split(' ').map((word) => {
    const w = document.createElement('span');
    for (const letter of word) {
      const el = document.createElement('i');
      el.textContent = letter;
      el.ariaHidden = 'true';
      el.style.setProperty('--i', i++);
      w.append(el);
    }
    return w;
  }));
  $('win-note').textContent = opened ? 'Go there from Games. It hides targets of its own.' : `${item.note ? `${item.note} ` : ''}${ball ? "It's in your hand now." : newBin ? 'It has taken the place of your old one.' : "It's on your wall now."} Swap it any time under Collection.`;
  $('win').className = '';
  $('win').hidden = false;
  showing.since = performance.now();
}

const PRIZE_MS = 5200;
function endPrize() {
  if (!showing || $('win').className) return;
  $('win').className = 'leaving';
  scene.putAway();
  setTimeout(() => {
    $('win').hidden = true;
    nextPrize();
  }, 320);
}

let bestBefore = 0;
function finish() {
  sounds.over();
  message.until = 0;
  readyAt = performance.now() + 900;
  const { score, daily } = game;
  $('copy').hidden = $('leave').hidden = !daily;
  $('again').textContent = input === 'hand' ? 'Pinch to go again' : 'Go again';
  $('over').hidden = false;
  if (daily) {
    const old = dailyBest();
    if (saved.daily?.day !== today()) saved.daily = { day: today() };
    if (!old || score > old.score) saved.daily[input] = { score, marks: game.marks };
    save();
    $('over-title').textContent = `${score} ${score === 1 ? 'point' : 'points'} today`;
    $('over-text').textContent = !old ? 'Your first try today. You can try to beat it.' : score > old.score ? `Better than your ${old.score} from before.` : `Your best today is ${old.score}.`;
    $('unlock').hidden = true;
    $('unlock-text').textContent = '';
    $('copy').textContent = 'Copy my best result';
    return;
  }
  const record = score > bestBefore;
  $('over-title').textContent = record ? `New best ${HOW[input]}: ${score}` : `${score} ${score === 1 ? 'point' : 'points'}`;
  const short = bestBefore - score;
  $('over-text').textContent = record
    ? bestBefore ? `You beat your old best of ${bestBefore}.` : 'Your first score to beat.'
    : short ? `${short} short of your best.` : 'Level with your best.';
  const progress = saved.total - saved.head;
  const things = [...PAPERS, ...WALLS, ...BINS].filter((p) => !unlocked(p));
  const next = things.filter((p) => p.at).sort((a, b) => a.at - b.at)[0];
  const dare = things.find((p) => p.feat);
  $('unlock').hidden = !next;
  if (next) $('unlock').value = progress / next.at;
  const left = next && next.at - progress;
  const kind = PAPERS.includes(next) ? 'ball' : WALLS.includes(next) ? 'wallpaper' : 'bin';
  $('unlock-text').textContent = next ? `${left} more ${left === 1 ? 'basket unlocks' : 'baskets unlock'} a new ${kind}: ${next.name}` : dare ? `Still to win: ${dare.name}. ${feat(dare.feat).name}.` : '';
}

function newRun(daily = null) {
  $('over').hidden = true;
  bestBefore = saved.best[input] ?? 0;
  held = null;
  enter(daily ? ROOMS[0] : room(saved.room));
  scene.sweep();
  scene.setNumber(0);
  game.newRun(daily);
}

function pickUp(p, t) {
  if (game.ball || held || panels.some((p) => !p.hidden)) return;
  if (showing) {
    if (t - showing.since < 1500) return; // let them see it first
    endPrize();
  }
  // Grabbing the next sheet is all it takes to play again.
  if (game.over) {
    if (t < readyAt) return;
    newRun(game.daily && throwsFor(today()));
  }
  held = { history: [] };
  carry(p, t);
  sounds.crumple();
}

function carry(p, t) {
  Object.assign(held, place(p.x, p.y / ratio));
  held.history.push({ t, ...p });
  if (held.history.length > 40) held.history.shift();
}

function release(speed) {
  const { x, y } = held;
  held = null;
  if (!game.throw({ x, y }, speed)) {
    say('Flick upward faster as you let go');
    return;
  }
  sounds.whoosh();
  $('meter').hidden = Boolean(game.warmup);
  const k = Math.max(0, Math.min(1, 0.5 + (game.ball.power - 1) * 0.9));
  $('mark').style.translate = `${k * 100}%`;
}

function onHands(found, t) {
  ratio = video.videoHeight / video.videoWidth;
  const hand = grip.update(found, t);
  if (!hand || !input) return;
  if (held) carry(hand.pinch, t);
  else if (grip.closed) pickUp(hand.pinch, t);
}

const pointer = (e) => ({ x: e.clientX / innerWidth, y: (e.clientY / innerHeight) * ratio });
$('scene').addEventListener('pointerdown', (e) => {
  openPanel(null);
  if (input !== 'mouse') return;
  pickUp(pointer(e), performance.now());
  $('scene').setPointerCapture(e.pointerId);
});
$('scene').addEventListener('pointermove', (e) => input === 'mouse' && held && carry(pointer(e), performance.now()));
$('scene').addEventListener('pointerup', () => input === 'mouse' && held && release(flick(held.history, performance.now())));
$('scene').addEventListener('pointercancel', () => input === 'mouse' && (held = null));

function prompt(t) {
  if (t < message.until) return message.text;
  if (game.ball || game.over) return '';
  if (input === 'hand' && !grip.hand) return 'Hold one hand up where the camera can see it';
  if (held) return input === 'hand' ? 'Now flick your hand up and open your fingers' : 'Now flick up and let go';
  if (input === 'hand' && grip.hand.fist) return 'Use your thumb and finger, like picking up a pin';
  const how = input === 'hand' ? 'Pinch your thumb and finger to pick up the paper' : isPhone ? 'Swipe up to throw' : 'Press and hold, flick up, then let go';
  if (game.daily) return `Throw ${game.marks.length + 1} of ${THROWS}. ${how}`;
  if (!game.warmup) return how;
  const n = game.warmup.length;
  return n ? `Warm-up ${n + 1} of ${WARMUP_THROWS}: same again, just as naturally` : `Warm-up 1 of ${WARMUP_THROWS}: ${how.toLowerCase()}`;
}

function render(t) {
  requestAnimationFrame(render);
  if (isEarly(t - last)) return;
  if (pace.frame(t - last)) scene.setDetail(LEVELS[pace.level]);
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  const before = game.ball;
  game.update(dt);
  if (before && !game.ball && input && (before.result === 'miss' || before.inside.id)) scene.leave(before);
  if (showing && t - showing.since > PRIZE_MS) endPrize();
  if (!input && !calm.matches && t > nextDemo) {
    nextDemo = t + 3200;
    game.setUp();
    game.throw({ x: 0.35, y: 1.15 }, { vx: 0, vy: game.comfort * 0.5 });
  }
  scene.draw(game, held, dt, input || innerWidth < 700 ? 0 : 0.27);
  if (!input) return demo.draw(t, calm.matches);

  const learning = input === 'hand' && game.warmup?.length === 0 && !game.ball && !calm.matches;
  $('coach').hidden = !learning;
  if (learning) reminder.draw(t);
  if (input === 'hand') {
    lens.begin(video, ratio, t);
    lens.px = Math.max(lens.px, lens.dpr * 0.6);
    if (grip.hand) lens.paperHand(grip.hand, grip.closed);
  }
  const text = showing ? '' : prompt(t);
  $('message').hidden = !text;
  if ($('message').textContent !== text) $('message').textContent = text;
  $('best').textContent = game.best;
  const all = game.daily ? THROWS : SHEETS;
  if ($('sheets').dataset.left !== `${game.sheets} of ${all}`) {
    $('sheets').dataset.left = `${game.sheets} of ${all}`;
    $('sheets').setAttribute('aria-label', game.sheets);
    $('sheets').replaceChildren(...Array.from({ length: all }, (_, i) => {
      const el = document.createElement('i');
      if (i >= game.sheets) el.className = 'used';
      return el;
    }));
  }
  const running = Object.entries(game.powers).map(([id, n]) => `${id}${n}`).join();
  if ($('powers').dataset.now !== running) {
    $('powers').dataset.now = running;
    $('powers').replaceChildren(...Object.entries(game.powers).map(([id, n]) => {
      const { name, color, icon, throws } = power(id);
      const el = document.createElement('li');
      el.style.setProperty('--color', color);
      el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>`;
      el.append(throws ? `${name}, ${n} ${n === 1 ? 'throw' : 'throws'}` : name);
      return el;
    }));
  }
  const wind = game.wind ? `${game.wind < 0 ? '←' : '→'} ${Math.abs(game.wind).toFixed(1)}` : 'Still';
  if ($('wind').textContent !== wind) $('wind').textContent = wind;
}

function warmUp() {
  held = null;
  newRun();
  $('meter').hidden = true;
  game.startWarmup();
}

async function start(kind) {
  $('start').disabled = $('mouse').disabled = true;
  try {
    sounds ??= new Sounds();
    sounds.on = saved.sound ?? true;
    sounds.resume();
    if (kind === 'hand') {
      stopCamera = await runCamera(video, {
        onStatus: (text, share) => status(text, { share }),
        onHands,
        onLost: () => toTitle('The camera stopped. Check that it is connected, then play again.', true),
        hands: isPhone ? 1 : 2,
        small: isPhone,
      });
      ratio = video.videoHeight / video.videoWidth;
    }
    game = new Game({ best: saved.best[kind], emit: onGame, typical: COMFORT[kind], grip: GRIP[kind], found: [...saved.found], room: room(saved.room) });
    Object.assign(game, { power: saved.power, paper: paper(saved.paper) });
    input = kind;
    $('best-name').textContent = kind === 'hand' ? 'Best by hand' : isPhone ? 'Best by swipe' : 'Best by mouse';
    $('intro').hidden = true;
    $('hud').hidden = false;
    $('camera').hidden = kind !== 'hand';
    $('lens').style.aspectRatio = 1 / ratio;
    if (saved.style[kind]) {
      Object.assign(game, saved.style[kind]);
      newRun();
    } else warmUp();
    if (isNews && saved.style[kind]) say('New: power-ups, a garage, and lots more to win. See Games and Collection.', 6000);
  } catch (err) {
    console.error(err);
    status(cameraProblem(err), { error: true });
  }
  $('start').disabled = $('mouse').disabled = false;
}

// Turns the camera off and goes back to the start page.
let stopCamera = null;
function toTitle(text, error = false) {
  stopCamera?.();
  stopCamera = null;
  openPanel(null);
  if (showing) scene.putAway();
  showing = held = input = null;
  prizes.length = 0;
  message.until = 0;
  grip.reset();
  game = new Game();
  scene.setRoom(ROOMS[0]);
  scene.sweep();
  scene.setNumber(0);
  $('hud').hidden = $('win').hidden = $('over').hidden = true;
  $('intro').hidden = false;
  status(text, { error });
  $('start').focus();
}
$('camera-off').onclick = () => toTitle('The camera is off.');

function drawSound() {
  $('sound').setAttribute('aria-checked', String(saved.sound ?? true));
}
$('sound').onclick = () => {
  saved.sound = !(saved.sound ?? true);
  sounds.on = saved.sound;
  if (saved.sound) sounds.crumple();
  save();
  drawSound();
};
drawSound();

$('start').onclick = () => start('hand');
$('mouse').onclick = () => start('mouse');
$('power').value = saved.power;
$('power').oninput = (e) => {
  saved.power = game.power = Number(e.target.value);
  save();
};
const openers = [...document.querySelectorAll('[data-opens]')];
const panels = openers.map((b) => $(b.dataset.opens));
function openPanel(id) {
  openers.forEach((b, i) => {
    panels[i].hidden = panels[i].id !== id;
    b.setAttribute('aria-expanded', String(!panels[i].hidden));
  });
  if (id) held = null;
  drawShelf();
  drawGames();
}
for (const [i, b] of openers.entries()) b.onclick = () => openPanel(panels[i].hidden ? panels[i].id : null);
addEventListener('keydown', (e) => e.key === 'Escape' && openPanel(null));
$('again').onclick = () => newRun(game.daily && throwsFor(today()));
$('leave').onclick = () => newRun();
$('daily').onclick = () => {
  openPanel(null);
  $('meter').hidden = true;
  newRun(throwsFor(today()));
};
$('copy').onclick = async () => {
  const { score, marks } = saved.daily[input];
  try {
    await navigator.clipboard.writeText(resultText(saved.daily.day, score, marks, 'https://lsuryatej.github.io/air-strings/air-toss.html', HOW[input]));
    $('copy').textContent = 'Copied. Paste it to a friend';
  } catch {
    $('copy').textContent = 'The browser did not allow copying';
  }
};
usePaper(saved.paper);
useWall(saved.wall);
useBin(saved.bin);
$('training').hidden = !['localhost', '127.0.0.1'].includes(location.hostname); // it needs serve.py
$('recalibrate').onclick = () => {
  openPanel(null);
  saved.power = game.power = 1;
  $('power').value = 1;
  warmUp();
};
requestAnimationFrame(render);
