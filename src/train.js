import { analyse } from './flick-report.js';
import { View } from './draw.js';
import { DRILLS, at, duration } from './drills.js';
import { Grip } from './grip.js';
import { cameraProblem, runCamera } from './tracker.js';

const $ = (id) => document.getElementById(id);
const TOTAL = DRILLS.reduce((n, d) => n + duration(d), 0);
const video = document.createElement('video');
video.playsInline = true;
video.muted = true;
const view = new View($('view'));
const grip = new Grip();
const beep = { ctx: null, last: '' };

let ratio = 9 / 16;
let elapsed = 0; // session time in ms, which stops while paused
let last = 0;
let running = false;
let frames = [];

const status = (text, error = false) => {
  $('status').textContent = text;
  $('status').classList.toggle('error', error);
};

const round = (v) => Math.round(v * 1e4) / 1e4;

function onHands(found, t) {
  ratio = video.videoHeight / video.videoWidth;
  grip.update(found, t);
  const now = running && at(elapsed);
  if (now) {
    frames.push({ t: Math.round(elapsed * 10) / 10, drill: now.drill.id, rep: now.rep ?? -1, phase: now.phase, hands: found.map((h) => h.map((p) => [round(p.x), round(p.y)])) });
  }
}

// A sound for each prompt, so you can watch your hand instead of the words.
function tone(freq) {
  const t = beep.ctx.currentTime;
  const env = new GainNode(beep.ctx, { gain: 0.15 });
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  const osc = new OscillatorNode(beep.ctx, { frequency: freq });
  osc.connect(env).connect(beep.ctx.destination);
  osc.start(t);
  osc.stop(t + 0.17);
}

function render(t) {
  requestAnimationFrame(render);
  // Pausing on a missing hand would hide the very problem being measured.
  if (running) elapsed += Math.min(100, t - last);
  last = t;
  view.begin(video, ratio, t);
  if (grip.hand) view.paperHand(grip.hand, grip.closed);
  if (!running) return;
  const now = at(elapsed);
  if (!now) return finish();
  const { drill, index, phase } = now;
  $('bar').value = elapsed / TOTAL;
  $('step').textContent = `Part ${index + 1} of ${DRILLS.length}${phase === 'intro' ? '' : `, ${now.rep + 1} of ${drill.reps}`}`;
  $('title').textContent = drill.title;
  $('text').textContent = drill.text;
  const cue = phase === 'intro' ? `${Math.ceil(now.left / 1000)}` : now.say;
  $('cue').textContent = cue;
  $('cue').classList.toggle('go', ['throw', 'open'].includes(phase));
  const key = `${index} ${now.rep} ${phase}`;
  if (key !== beep.last) {
    beep.last = key;
    if (phase !== 'intro') tone(['throw', 'open'].includes(phase) ? 880 : 520);
  }
}

async function finish() {
  running = false;
  $('pause').hidden = $('cue').hidden = $('bar').hidden = true;
  $('step').textContent = 'Done';
  $('title').textContent = 'Thank you';
  const recording = { version: 2, ratio, agent: navigator.userAgent, frames };
  const { drills } = analyse(recording);
  const sum = (k) => Object.values(drills).reduce((n, d) => n + d[k], 0);
  $('text').textContent = `The game caught ${sum('caught')} of your ${sum('reps')} moves.`;
  $('start').textContent = 'Record again';
  $('start').hidden = false;
  try {
    const res = await fetch('/recordings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(recording) });
    if (!res.ok) throw new Error(`the server answered ${res.status}`);
    status(`Saved as recordings/${(await res.json()).saved}.`);
  } catch (err) {
    status(`Could not save: ${err.message}. Restart with npm start, then record again.`, true);
  }
}

// Recordings are saved by serve.py, so the public site has nowhere to put them.
if (!['localhost', '127.0.0.1'].includes(location.hostname)) {
  $('start').disabled = true;
  status('The training room only works when you run the game on your own computer.');
}

$('start').onclick = async () => {
  $('start').disabled = true;
  try {
    beep.ctx ??= new AudioContext();
    beep.ctx.resume();
    if (!video.srcObject) {
      await runCamera(video, { onStatus: (text) => status(text), onHands });
      requestAnimationFrame(render);
    }
    frames = [];
    elapsed = 0;
    running = true;
    $('start').hidden = true;
    $('pause').hidden = $('cue').hidden = $('bar').hidden = false;
    $('pause').textContent = 'Pause';
    status('Only hand positions are saved. Never video.');
  } catch (err) {
    console.error(err);
    status(cameraProblem(err), true);
  }
  $('start').disabled = false;
};
$('pause').onclick = () => {
  running = !running;
  $('pause').textContent = running ? 'Pause' : 'Carry on';
};
