import { Coach } from './coach.js';
import { View } from './draw.js';
import { Grip } from './grip.js';
import { THROWS, dayOf, resultText, throwsFor } from './daily.js';
import { LEVELS, Pace } from './pace.js';
import { PAPERS, homeOf, owned, paper } from './papers.js';
import { GOALS, ROOMS, room } from './rooms.js';
import { AIM, COMFORT, Game, SHEETS, WARMUP_THROWS, flick } from './toss-game.js';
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
// style: { hand, mouse }, each { comfort, lean } from the warm-up. total: baskets
// over all runs. found: hidden targets hit. Both unlock balls. paper: the one in use.
// goals: those done, which open the second room. daily: { day, best, marks }.
// Kept under the game's first name, so nobody loses their scores.
const saved = read('paper-toss-2', { best: 0, power: 1, total: 0 });
saved.style ??= {};
saved.found ??= [];
saved.goals ??= [];
if (typeof saved.paper === 'number') saved.paper = ['notepad', 'newspaper', 'blueprint', 'gold'][saved.paper]; // how it used to be saved
delete saved.comfort; // measured in older ways
delete saved.fit;
const unlocked = (p) => owned(p, saved);
const roomIsOpen = (r) => !r.locked || GOALS.every((g) => saved.goals.includes(g.id));
const PRIZES = [...PAPERS.map((ball) => ({ ball })), ...WALLS.map((w) => ({ wall: w })), ...ROOMS.map((r) => ({ room: r }))];
const isOpen = (p) => (p.room ? roomIsOpen(p.room) : unlocked(p.ball ?? p.wall));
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
const pace = new Pace(isPhone ? 1 : 0);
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
    const trick = { furniture: 'Off the furniture', floor: 'Off the floor', rim: 'Off the rim' }[e.trick];
    if (trick) say(`${trick}${e.id ? ` into the ${e.name}` : ' and in'}! +${e.points}`, 2400);
    else if (e.id) say(`${e.name[0].toUpperCase()}${e.name.slice(1)}, +${e.points}`);
    else say(e.centre ? `Dead centre, +${e.points}` : e.streak > 1 ? `${e.streak} in a row` : 'In!');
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
    saved.best = game.best;
    saved.found = game.found;
    save();
    const won = PRIZES.filter((p) => isOpen(p) && !had.includes(p));
    prizes.push(...won.map((p) => ({ ...p, from: p.ball?.find && p.ball.find === e.id ? e : null })));
    if (!showing) nextPrize();
  } else if (e.type === 'miss') {
    if (game.warmup) say(`${e.why}, but that still helps`, 1200);
    else if (game.daily) say(e.why);
    else say(game.slump === 2 && e.sheets ? `${e.why}. Here's an easier one` : e.why, 2000);
  } else if (e.type === 'over') finish();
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

// The daily throws are always in the study, so everyone has the same room.
function enter(r) {
  scene.setRoom(r);
  game.enter(r);
}

const today = () => dayOf(new Date());
const dailyBest = () => (saved.daily?.day === today() ? saved.daily : null);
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
  $('daily-best').textContent = learning ? 'Finish your warm-up throws first.' : best ? `Your best today: ${best.score}. New throws tomorrow.` : 'You have not played today yet.';
  $('daily').disabled = learning;
  $('daily').textContent = best ? 'Play them again' : "Play today's throws";
}

// The balls and wallpapers you can choose from. Hidden targets stay a secret until one is hit.
let pictures = null;
let tiles = null;
function choice(p, src, chosen, use) {
  const el = document.createElement('button');
  const label = document.createElement('span');
  const left = p.at - saved.total;
  el.disabled = !unlocked(p);
  label.textContent = !el.disabled ? p.name : p.at ? `${left} more ${left === 1 ? 'basket' : 'baskets'}` : 'Still hidden';
  el.append(Object.assign(new Image(), { src, alt: '' }), label);
  el.setAttribute('aria-pressed', String(p.id === chosen));
  el.onclick = () => {
    use();
    sounds.crumple();
  };
  return el;
}
function drawShelf() {
  if ($('balls').hidden) return;
  pictures ??= portraits(PAPERS);
  // A room's balls are listed once something in it has been found.
  const known = (r) => r.targets.some((t) => saved.found.includes(t.id));
  const shown = PAPERS.filter((p) => !homeOf(p) || known(homeOf(p)));
  tiles ??= WALLS.map((w) => tile(w, document.createElement('canvas')).toDataURL());
  $('rolls').replaceChildren(...WALLS.map((w) => choice(w, tiles[WALLS.indexOf(w)], saved.wall, () => useWall(w.id))));
  $('shelf').replaceChildren(...shown.map((p) => choice(p, pictures[PAPERS.indexOf(p)], saved.paper, () => usePaper(p.id))));
  const { name, note } = paper(saved.paper);
  const hidden = ROOMS.filter(known).map((r) => {
    const n = r.targets.filter((t) => saved.found.includes(t.id)).length;
    return n === r.targets.length ? ` You found every hidden target in the ${r.name.toLowerCase()}.` : ` Hidden targets found in the ${r.name.toLowerCase()}: ${n} of ${r.targets.length}.`;
  }).join('');
  $('about').textContent = `${name}. ${note ?? 'Flies like plain paper.'}${hidden}`;
}

// New balls are shown one at a time, over the room.
const prizes = [];
let showing = null;
function nextPrize() {
  showing = prizes.shift();
  if (!showing) return;
  const { ball, wall: paperRoll, room: opened, from } = showing;
  const item = ball ?? paperRoll ?? opened;
  message.until = 0;
  sounds.unlock();
  if (ball) usePaper(ball.id);
  else if (paperRoll) useWall(paperRoll.id);
  scene.celebrate(showing, from?.id);
  $('win-line').textContent = opened ? 'All three goals done. New room unlocked!' : from ? `You hit the ${from.name}. New ball unlocked!` : ball?.all ? `You found every hidden target in the ${homeOf(ball).name.toLowerCase()}!` : `${item.at} baskets thrown. New ${ball ? 'ball' : 'wallpaper'} unlocked!`;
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
  $('win-note').textContent = opened ? 'Go there from Games. It hides targets of its own.' : `${item.note ? `${item.note} ` : ''}${ball ? "It's in your hand now." : "It's on your wall now."} Swap it any time under Balls.`;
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
    if (!old || score > old.score) saved.daily = { day: today(), score, marks: game.marks };
    save();
    $('over-title').textContent = `${score} ${score === 1 ? 'point' : 'points'} today`;
    $('over-text').textContent = !old ? 'Your first try today. You can try to beat it.' : score > old.score ? `Better than your ${old.score} from before.` : `Your best today is ${old.score}.`;
    $('unlock').hidden = true;
    $('unlock-text').textContent = '';
    $('copy').textContent = 'Copy my best result';
    return;
  }
  const record = score > bestBefore;
  $('over-title').textContent = record ? `New best: ${score}` : `${score} ${score === 1 ? 'point' : 'points'}`;
  const short = bestBefore - score;
  $('over-text').textContent = record
    ? bestBefore ? `You beat your old best of ${bestBefore}.` : 'Your first score to beat.'
    : short ? `${short} short of your best.` : 'Level with your best.';
  const next = [...PAPERS, ...WALLS].filter((p) => p.at && !unlocked(p)).sort((a, b) => a.at - b.at)[0];
  $('unlock').hidden = !next;
  if (next) $('unlock').value = saved.total / next.at;
  const left = next && next.at - saved.total;
  $('unlock-text').textContent = next ? `${left} more ${left === 1 ? 'basket unlocks' : 'baskets unlock'} a new ${PAPERS.includes(next) ? 'ball' : 'wallpaper'}: ${next.name}` : '';
}

function newRun(daily = null) {
  $('over').hidden = true;
  bestBefore = saved.best;
  held = null;
  enter(daily ? ROOMS[0] : room(saved.room));
  scene.sweep();
  scene.setNumber(0);
  game.newRun(daily);
}

// A point on the camera frame or window, as fractions, to a place in the room.
const place = (fx, fy) => ({ x: (fx - 0.5) * 2.2, y: 1.9 - fy * 1.25 });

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
    game = new Game({ best: saved.best, emit: onGame, typical: COMFORT[kind], found: [...saved.found], room: room(saved.room) });
    Object.assign(game, { power: saved.power, paper: paper(saved.paper) });
    input = kind;
    $('intro').hidden = true;
    $('hud').hidden = false;
    $('camera').hidden = kind !== 'hand';
    $('lens').style.aspectRatio = 1 / ratio;
    if (saved.style[kind]) {
      Object.assign(game, saved.style[kind]);
      newRun();
    } else warmUp();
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
  const { day, score, marks } = saved.daily;
  try {
    await navigator.clipboard.writeText(resultText(day, score, marks, 'https://lsuryatej.github.io/air-strings/air-toss.html'));
    $('copy').textContent = 'Copied. Paste it to a friend';
  } catch {
    $('copy').textContent = 'The browser did not allow copying';
  }
};
usePaper(saved.paper);
useWall(saved.wall);
$('training').hidden = !['localhost', '127.0.0.1'].includes(location.hostname); // it needs serve.py
$('recalibrate').onclick = () => {
  openPanel(null);
  saved.power = game.power = 1;
  $('power').value = 1;
  warmUp();
};
requestAnimationFrame(render);
