import { Engine, dist } from './engine.js';
import { noteForLength, noteName } from './music.js';
import { Renderer } from './draw.js';
import { Synth } from './synth.js';
import { cameraProblem, runCamera } from './tracker.js';
import { Learn } from './learn.js';

const $ = (id) => document.getElementById(id);
const STORE = 'air-strings-layouts';
const renderer = new Renderer($('view'));
const engine = new Engine(onEvent);
const video = document.createElement('video');
video.playsInline = true;
video.muted = true;

let synth;
let camera = false; // false while playing with the mouse
let screen = 'learn';
let freeStrings = [];
let ratio = 9 / 16;
let layouts = readLayouts();
const perf = { frames: 0, since: 0, ms: 0 };
const learn = new Learn({ engine, play: sound, usingCamera: () => camera });

function sound(s, strength, at) {
  synth.play(s.id, s.midi, strength, Math.max(-0.7, Math.min(0.7, (s.a.x + s.b.x - 1) * 0.8)));
  renderer.burst(s, at, strength);
}

function onEvent(e) {
  const s = e.string;
  if (engine.tapping && e.type === 'pluck') learn.hit(s, e.strength, e.at);
  else if (e.type === 'upward') learn.upward();
  else if (e.type === 'pluck') {
    sound(s, e.strength, e.at);
    log(`flick ${Math.round(e.speed * 1280)} px/s`, `play ${noteName(s.midi)}`, 'pluck');
  } else if (e.type === 'place') {
    synth.prepare(s.midi);
    log(`let go, ${Math.round(dist(s.a, s.b) * 1280)} px`, `string is ${noteName(s.midi)}`);
  } else if (e.type === 'pinch') log(`fingers touch, gap ${e.gap.toFixed(2)}`, 'pinch');
  else if (e.type === 'pull') log('both hands pinch', 'pull a string');
  else if (e.type === 'grab') log('pinch at an end', 'stretch it');
  else if (e.type === 'remove') log('string closed up', 'remove it');
  else if (e.type === 'hand') log('new hand, 21 points', 'follow it');
  else if (e.type === 'lost') log('hand left the picture', 'let it go');
}

function log(what, result, kind = '') {
  const li = document.createElement('li');
  li.className = kind;
  const b = document.createElement('b');
  b.textContent = result;
  li.append(what, b);
  $('lines').append(li);
  while ($('lines').children.length > 10) $('lines').firstChild.remove();
}

function status(text, error = false) {
  $('status').textContent = text;
  $('status').classList.toggle('error', error);
}

async function start(withCamera) {
  $('start').disabled = $('mouse').disabled = true;
  try {
    synth ??= new Synth();
    synth.resume();
    if (withCamera) await runCamera(video, {
      onHands,
      onStatus: (text, share) => status(share > 0 && share < 1 ? `${text} ${Math.round(share * 100)}%` : text),
    });
    camera = withCamera;
    $('intro').hidden = true;
    $('controls').hidden = false;
    show('learn');
    requestAnimationFrame(render);
  } catch (err) {
    console.error(err);
    status(cameraProblem(err), true);
  }
  $('start').disabled = $('mouse').disabled = false;
}

function onHands(hands, t, ms) {
  perf.ms += ms;
  perf.frames++;
  ratio = video.videoHeight / video.videoWidth;
  engine.update(hands, t);
  if (t - perf.since > 500) {
    $('perf').textContent = `${Math.round((perf.frames * 1000) / (t - perf.since))} fps  ${Math.round(perf.ms / perf.frames)} ms`;
    Object.assign(perf, { frames: 0, since: t, ms: 0 });
    const n = engine.hands.length;
    $('counts').textContent = `hands ${n}   points ${n * 21}   strings ${engine.strings.length}`;
  }
}

function render(t) {
  requestAnimationFrame(render);
  const held = new Set(engine.hands.map((h) => h.hold?.string));
  for (const s of engine.strings) s.held = s.draft || held.has(s);
  $('hint').hidden = screen !== 'free' || engine.strings.length > 0;
  if (screen === 'learn') learn.coach(t);
  renderer.draw(camera ? video : null, ratio, engine, t);
}

function show(next) {
  if (next === 'learn') {
    if (screen === 'free') freeStrings = engine.strings;
    engine.tapping = true;
    learn.choose();
  } else {
    learn.leave();
    engine.tapping = false;
    engine.clear();
    engine.strings = freeStrings;
    $('hint').textContent = camera ? 'Pinch with both hands and pull apart' : 'Drag to make a string, then move across it';
  }
  screen = next;
  $('log').hidden = !camera || next !== 'free';
  for (const b of document.querySelectorAll('[data-screen]')) b.setAttribute('aria-pressed', b.dataset.screen === next);
  for (const set of document.querySelectorAll('[data-for]')) set.hidden = set.dataset.for !== next;
}

// Mouse: drag to make a string, move across one to play it.
let drag = null;
let mouse = null;
const mouseFinger = {};
$('view').addEventListener('pointerdown', (e) => {
  if (camera || engine.tapping) return;
  const p = renderer.toFrame(e.clientX, e.clientY);
  drag = engine.add(p, p, performance.now(), true);
  $('view').setPointerCapture(e.pointerId);
});
$('view').addEventListener('pointermove', (e) => {
  if (camera) return;
  const p = renderer.toFrame(e.clientX, e.clientY);
  const t = performance.now();
  if (engine.tapping) {
    if (mouse && t - mouse.t < 200) engine.tap(mouse, p, t - mouse.t, t, mouseFinger);
  } else if (drag) {
    drag.b = p;
    drag.midi = noteForLength(dist(drag.a, drag.b), engine.mode, drag.midi);
  } else if (mouse && t - mouse.t < 120) engine.sweep(mouse, p, t - mouse.t, t);
  mouse = { ...p, t };
});
const drop = () => {
  if (drag && engine.strings.includes(drag)) {
    drag.quietUntil = performance.now() + 150;
    engine.finish(drag);
  }
  drag = null;
};
$('view').addEventListener('pointerup', drop);
$('view').addEventListener('pointercancel', drop);

function setMode(mode) {
  engine.mode = mode;
  for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === mode);
}

function readLayouts() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) ?? {};
  } catch {
    return {};
  }
}

function showLayouts(selected = '') {
  $('layouts').replaceChildren(new Option('Saved layouts', ''), ...Object.keys(layouts).map((n) => new Option(n, n)));
  $('layouts').value = selected;
  $('layouts').disabled = !Object.keys(layouts).length;
  $('forget').hidden = !selected;
}

function storeLayouts(selected) {
  localStorage.setItem(STORE, JSON.stringify(layouts));
  showLayouts(selected);
}

for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => setMode(b.dataset.mode);
for (const b of document.querySelectorAll('[data-screen]')) b.onclick = () => b.dataset.screen !== screen && show(b.dataset.screen);
$('start').onclick = () => start(true);
$('mouse').onclick = () => start(false);
$('undo').onclick = () => engine.undo();
$('clear').onclick = () => engine.clear();
$('save').onclick = () => {
  if (!engine.strings.length) return;
  const name = prompt('Name this layout', $('layouts').value || `Layout ${Object.keys(layouts).length + 1}`)?.trim();
  if (!name) return;
  layouts = { ...layouts, [name]: engine.save() };
  storeLayouts(name);
};
$('layouts').onchange = (e) => {
  const layout = layouts[e.target.value];
  $('forget').hidden = !layout;
  if (!layout) return;
  engine.load(layout, performance.now());
  setMode(engine.mode);
  engine.strings.forEach((s) => synth.prepare(s.midi));
};
$('forget').onclick = () => {
  delete layouts[$('layouts').value];
  storeLayouts();
};
showLayouts();
