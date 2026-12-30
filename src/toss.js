import { View } from './draw.js';
import { Grip } from './grip.js';
import { COMFORT, Game, SHEETS, WARMUP_THROWS, flick } from './toss-game.js';
import { PAPERS, Scene } from './toss-scene.js';
import { Sounds } from './toss-sound.js';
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
// style: { hand, mouse }, each { comfort, lean } from the warm-up. total: baskets over all runs, which unlocks papers.
const saved = read('paper-toss-2', { best: 0, power: 1, total: 0, paper: 0 });
saved.style ??= {};
delete saved.comfort; // measured in older ways
delete saved.fit;
const save = () => localStorage.setItem('paper-toss-2', JSON.stringify(saved));

const scene = new Scene($('scene'));
const lens = new View($('lens'));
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
// Recorded aimed throws moved the thumb about one hand size sideways, which
// should reach a bin near the wall.
const AIM = 0.4;
const grip = new Grip({ onRelease: (move) => held && release(move ? { vx: AIM * move.aim * move.speed, vy: move.speed } : { vx: 0, vy: 0 }) });

function say(text, ms = 1700) {
  message = { text, until: performance.now() + ms };
}

function onGame(e) {
  if (e.type === 'in') {
    sounds.score(Math.max(1, e.streak));
    scene.hitBin(1.6);
    if (game.warmup) return say(game.warmup.length < WARMUP_THROWS ? 'In! Nice throw' : 'In! Now I know your throw', 1200);
    scene.setNumber(game.score);
    say(e.centre ? 'Dead centre, +2' : e.streak > 1 ? `${e.streak} in a row` : 'In!');
    saved.total++;
    saved.best = game.best;
    save();
    const won = PAPERS.findIndex((p) => p.at === saved.total);
    if (won > 0) {
      sounds.unlock();
      usePaper(won);
      say(`New paper: ${PAPERS[won].name}`, 2600);
    }
  } else if (e.type === 'miss') {
    if (game.warmup) say(`${e.why}, but that still helps`, 1200);
    else say(game.slump === 2 && e.sheets ? `${e.why}. Here's an easier one` : e.why, 2000);
  } else if (e.type === 'over') finish();
  else if (e.type === 'rim') {
    sounds.rim();
    scene.hitBin(2.4);
  } else if (e.type === 'bounce') sounds.bounce();
  else if (e.type === 'calibrated') {
    saved.style[input] = { comfort: e.comfort, lean: e.lean };
    save();
    say('Got it. The game now fits your throw.', 2600);
  }
}

function usePaper(index) {
  saved.paper = index;
  save();
  scene.setPaper(index);
  $('papers').replaceChildren(
    ...PAPERS.map((p, i) => {
      const o = new Option(saved.total >= p.at ? p.name : `${p.name}, at ${p.at} baskets`, i);
      o.disabled = saved.total < p.at;
      return o;
    }),
  );
  $('papers').value = index;
}

let bestBefore = 0;
function finish() {
  sounds.over();
  message.until = 0;
  readyAt = performance.now() + 900;
  const { score } = game;
  const record = score > bestBefore;
  $('over-title').textContent = record ? `New best: ${score}` : `${score} ${score === 1 ? 'point' : 'points'}`;
  const short = bestBefore - score;
  $('over-text').textContent = record
    ? bestBefore ? `You beat your old best of ${bestBefore}.` : 'Your first score to beat.'
    : short ? `${short} short of your best.` : 'Level with your best.';
  const next = PAPERS.find((p) => p.at > saved.total);
  $('unlock').hidden = !next;
  if (next) $('unlock').value = saved.total / next.at;
  const left = next && next.at - saved.total;
  $('unlock-text').textContent = next ? `${left} more ${left === 1 ? 'basket unlocks' : 'baskets unlock'} ${next.name} paper` : 'Every paper unlocked.';
  $('again').textContent = input === 'hand' ? 'Pinch to go again' : 'Go again';
  $('over').hidden = false;
}

function newRun() {
  $('over').hidden = true;
  bestBefore = saved.best;
  scene.sweep();
  scene.setNumber(0);
  game.newRun();
}

// A point on the camera frame or window, as fractions, to a place in the room.
const place = (fx, fy) => ({ x: (fx - 0.5) * 2.2, y: 1.9 - fy * 1.25 });

function pickUp(p, t) {
  if (game.ball || held || !$('settings').hidden) return;
  // Grabbing the next sheet is all it takes to play again.
  if (game.over) {
    if (t < readyAt) return;
    newRun();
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
  $('settings').hidden = true;
  $('open-settings').setAttribute('aria-expanded', 'false');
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
  if (input === 'hand' && !grip.hand) return 'Hold a hand up so the camera can see it';
  if (held) return 'Flick up and let go';
  if (input === 'hand' && grip.hand.fist) return 'Use your thumb and finger, like picking up a pin';
  const how = input === 'hand' ? 'Pinch to pick up the paper' : 'Press, flick upward and let go';
  if (!game.warmup) return how;
  const n = game.warmup.length;
  return n ? `Warm-up ${n + 1} of ${WARMUP_THROWS}: again, just as naturally` : `Warm-up 1 of ${WARMUP_THROWS}: ${how.toLowerCase()}`;
}

function render(t) {
  requestAnimationFrame(render);
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  const before = game.ball;
  game.update(dt);
  if (before?.result === 'miss' && !game.ball && input) scene.leave(before);
  if (!input && !calm.matches && t > nextDemo) {
    nextDemo = t + 3200;
    game.setUp();
    game.throw({ x: 0.35, y: 1.15 }, { vx: 0, vy: game.comfort * 0.5 });
  }
  scene.draw(game, held, dt, input || innerWidth < 700 ? 0 : 0.16);
  if (!input) return;

  if (input === 'hand') {
    lens.begin(video, ratio, t);
    lens.px = Math.max(lens.px, lens.dpr * 0.6);
    if (grip.hand) lens.paperHand(grip.hand, grip.closed);
  }
  const text = prompt(t);
  $('message').hidden = !text;
  if ($('message').textContent !== text) $('message').textContent = text;
  $('best').textContent = game.best;
  if ($('sheets').dataset.left !== String(game.sheets)) {
    $('sheets').dataset.left = game.sheets;
    $('sheets').setAttribute('aria-label', game.sheets);
    $('sheets').replaceChildren(...Array.from({ length: SHEETS }, (_, i) => {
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
  const status = (text, error = false) => {
    $('status').textContent = text;
    $('status').classList.toggle('error', error);
  };
  try {
    sounds ??= new Sounds();
    sounds.resume();
    if (kind === 'hand') await runCamera(video, { onStatus: status, onHands });
    game = new Game({ best: saved.best, emit: onGame, typical: COMFORT[kind] });
    game.power = saved.power;
    input = kind;
    $('intro').hidden = true;
    $('hud').hidden = false;
    $('lens').hidden = kind !== 'hand';
    $('lens').style.aspectRatio = 1 / ratio;
    if (saved.style[kind]) {
      Object.assign(game, saved.style[kind]);
      newRun();
    } else warmUp();
  } catch (err) {
    console.error(err);
    status(cameraProblem(err), true);
  }
  $('start').disabled = $('mouse').disabled = false;
}

$('start').onclick = () => start('hand');
$('mouse').onclick = () => start('mouse');
$('power').value = saved.power;
$('power').oninput = (e) => {
  saved.power = game.power = Number(e.target.value);
  save();
};
$('open-settings').onclick = () => {
  $('settings').hidden = !$('settings').hidden;
  $('open-settings').setAttribute('aria-expanded', String(!$('settings').hidden));
};
$('again').onclick = () => newRun();
$('papers').onchange = (e) => usePaper(Number(e.target.value));
usePaper(saved.paper);
$('training').hidden = !['localhost', '127.0.0.1'].includes(location.hostname); // it needs serve.py
$('recalibrate').onclick = () => {
  $('settings').hidden = true;
  $('open-settings').setAttribute('aria-expanded', 'false');
  saved.power = game.power = 1;
  $('power').value = 1;
  warmUp();
};
requestAnimationFrame(render);
