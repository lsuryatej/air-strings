import { READERS, WARMUPS, compare, fit, plan, verdict } from './aim-plan.js';
import { View } from './draw.js';
import { Grip } from './grip.js';
import { AIM, COMFORT, GRIP, Game, place } from './toss-game.js';
import { Scene } from './toss-scene.js';
import { Sounds } from './toss-sound.js';
import { cameraProblem, runCamera } from './tracker.js';

const $ = (id) => document.getElementById(id);
const video = Object.assign(document.createElement('video'), { playsInline: true, muted: true });
const scene = new Scene($('scene'));
scene.setDetail({ pixels: 1.5, shadows: 2048 });
const lens = new View($('lens'));
const round = (v) => Math.round(v * 1e4) / 1e4;
const FEELS = ['It went where I aimed', 'Roughly', 'Not where I aimed'];
const STRAIGHT = { name: 'Straight ahead', x: 0, z: 3.2, wind: 0 };

let sounds = null;
let ratio = 9 / 16;
let held = null;
let playing = false;
let rounds = []; // the warm-up, then four rounds
let turn = 0;
let styles = null;
let log = null; // what gets saved
let last = 0;
let say = { text: '', until: 0 };
const game = new Game({ typical: COMFORT.hand, grip: GRIP.hand, emit: onGame });
game.targets = [];
const grip = new Grip({ onRelease: (move, t) => held && release(move, t) });

function tell(text, ms = 1600) {
  say = { text, until: performance.now() + ms };
}

function onGame(e) {
  if (e.type === 'in') {
    sounds.score(1);
    scene.hit(undefined, 1.6);
    tell('In!');
  } else if (e.type === 'miss') tell(e.why);
  else if (e.type === 'rim') sounds.rim();
  else if (e.type === 'bounce') sounds.bounce();
  else if (e.type === 'over') endRound();
}

function startRound() {
  const { reader, spots } = rounds[turn];
  $('over').hidden = true;
  $('facts').hidden = false;
  game.newRun(spots);
  game.targets = [];
  // While warming up, the game does not know this player yet, so it helps a lot.
  Object.assign(game, reader ? { ...styles[reader], help: 0.35 } : { comfort: COMFORT.hand, lean: 0, help: 0.85 });
  playing = true;
}

function endRound() {
  playing = false;
  if (!rounds[turn].reader) {
    styles = Object.fromEntries(Object.keys(READERS).map((id) => [id, fit(log.warmups, id)]));
    turn++;
    return ask('Now the real throws', 'The bin moves after each one. Aim at it as naturally as you can.', ['Go'], startRound);
  }
  ask(`Round ${turn} of 4 done`, 'How did your throws go in this round?', FEELS, (feel) => {
    log.feels.push({ reader: rounds[turn].reader, feel });
    if (++turn === rounds.length) finish();
    else startRound();
  });
}

function ask(title, text, answers, then) {
  $('facts').hidden = true;
  $('title').textContent = title;
  $('text').textContent = text;
  $('status').textContent = '';
  $('answers').replaceChildren(...answers.map((answer) => {
    const el = Object.assign(document.createElement('button'), { textContent: answer });
    el.className = answers.length === 1 ? 'primary' : '';
    el.onclick = () => then(answer);
    return el;
  }));
  $('over').hidden = false;
  $('answers').firstChild.focus();
}

async function finish() {
  const scores = compare(log);
  const { better, worse, sure } = verdict(log);
  const cm = (v) => `${Math.round(v * 100)} cm`;
  $('result').innerHTML = `<thead><tr><td></td><th>Now</th><th>New</th></tr></thead><tbody>${[
    ['Lands from the middle', (s) => cm(s.off)], ['Off to a side', (s) => cm(s.side)], ['Too short or long', (s) => cm(s.depth)], ['Would go in', (s) => `${s.in} of ${s.of}`],
    ['Went where you aimed', (s, id) => `${log.feels.filter((f) => f.reader === id && f.feel === FEELS[0]).length} of 2 rounds`],
  ].map(([name, of]) => `<tr><th>${name}</th><td>${of(scores.thumb, 'thumb')}</td><td>${of(scores.whole, 'whole')}</td></tr>`).join('')}</tbody>`;
  $('result').hidden = false;
  ask(sure ? (better > worse ? 'The new way aims better' : 'The way it is now aims better') : 'Too close to call', `The new way was closer in ${better} throws and further off in ${worse}. Distances are without the game's help.`, ['Test again'], begin);
  try {
    const res = await fetch('recordings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(log) });
    if (!res.ok) throw new Error(`the server answered ${res.status}`);
    $('status').textContent = `Saved as recordings/${(await res.json()).saved}. Tell Claude you are done.`;
  } catch {
    $('status').textContent = 'Not saved, because this page can only save on your own computer, at localhost:5190.';
  }
}

function release(move, t) {
  const start = { x: held.x, y: held.y };
  held = null;
  const { reader, spots } = rounds[turn];
  const spot = spots[game.marks.length];
  const read = move && READERS[reader ?? 'thumb'].of(move);
  if (!read || !game.throw(start, { vx: AIM * read.aim * read.speed, vy: read.speed })) {
    log.weak.push({ t: round(t), round: turn });
    return tell('Flick upward faster as you let go');
  }
  sounds.whoosh();
  if (reader) log.throws.push({ t: round(t), round: turn, reader, spot, start, move });
  else log.warmups.push(move);
}

function onHands(found, t) {
  ratio = video.videoHeight / video.videoWidth;
  const hand = grip.update(found, t);
  if (playing) log.frames.push({ t: round(t), hands: found.map((h) => h.map((p) => [round(p.x), round(p.y)])) });
  if (!hand || !playing) return;
  if (!held && grip.closed && !game.ball && !game.over) {
    held = {};
    sounds.crumple();
  }
  if (held) Object.assign(held, place(hand.pinch.x, hand.pinch.y / ratio));
}

function render(t) {
  requestAnimationFrame(render);
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  const before = game.ball;
  if (playing) game.update(dt);
  if (before && !game.ball && before.result === 'miss') scene.leave(before);
  scene.draw(game, held, dt);
  if (video.srcObject) {
    lens.begin(video, ratio, t);
    lens.px = Math.max(lens.px, lens.dpr * 0.6);
    if (grip.hand) lens.paperHand(grip.hand, grip.closed);
  }
  const spots = rounds[turn]?.spots;
  const now = spots?.[Math.min(spots.length - 1, game.marks.length - (game.ball?.result ? 1 : 0))];
  if (playing && now && $('spot').textContent !== now.name) $('spot').textContent = now.name;
  $('left').textContent = game.sheets;
  const text = !playing ? '' : t < say.until ? say.text : game.ball ? '' : held ? 'Flick up and open your fingers' : grip.hand ? 'Pinch to pick up the paper' : 'Hold one hand up where the camera can see it';
  $('message').hidden = !text;
  if ($('message').textContent !== text) $('message').textContent = text;
}

function begin() {
  $('result').hidden = true;
  rounds = [{ spots: Array(WARMUPS).fill(STRAIGHT) }, ...plan()];
  turn = 0;
  log = { kind: 'aim', version: 2, grip: GRIP.hand, ratio, agent: navigator.userAgent, warmups: [], throws: [], weak: [], feels: [], frames: [] };
  scene.sweep();
  startRound();
}

$('start').onclick = async () => {
  $('start').disabled = true;
  try {
    sounds ??= new Sounds();
    sounds.resume();
    await runCamera(video, {
      onStatus: (text) => ($('status').textContent = text),
      onHands,
      onLost: () => location.reload(),
    });
    ratio = video.videoHeight / video.videoWidth;
    $('camera').hidden = false;
    $('lens').style.aspectRatio = 1 / ratio;
    begin();
  } catch (err) {
    console.error(err);
    $('status').textContent = cameraProblem(err);
    $('status').classList.add('error');
    $('start').disabled = false;
  }
};
requestAnimationFrame(render);
