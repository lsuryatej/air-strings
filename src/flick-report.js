import { Grip } from './grip.js';

// People let go a little before or after the prompt.
const EARLY = 650;
const LATE = 950;

// Runs a recording through the game's own detection code and compares what it
// saw with what the player was asked to do.
export function analyse({ frames }) {
  const releases = [];
  let now = null;
  const grip = new Grip({ onRelease: (move, t) => move && releases.push({ ...move, t, drill: now }) });
  const cues = new Map();
  const throwing = new Set(frames.filter((f) => f.phase === 'throw').map((f) => f.drill));
  let seen = 0;
  for (const f of frames) {
    now = f.drill;
    grip.update(f.hands.map((h) => h.map(([x, y]) => ({ x, y }))), f.t);
    seen += f.hands.length > 0;
    const key = `${f.drill}/${f.rep}`;
    if (f.phase === 'throw' && !cues.has(key)) cues.set(key, { drill: f.drill, t: f.t });
  }
  const drills = {};
  for (const { drill, t } of cues.values()) {
    const d = (drills[drill] ??= { reps: 0, caught: 0, extra: 0, speeds: [], aims: [] });
    d.reps++;
    const near = releases.filter((e) => e.t > t - EARLY && e.t < t + LATE);
    if (!near.length) continue;
    const move = near.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
    d.caught++;
    d.extra += near.length - 1;
    d.speeds.push(move.speed);
    d.aims.push(move.aim);
  }
  return { fps: (1000 * (frames.length - 1)) / (frames.at(-1).t - frames[0].t), seen: seen / frames.length, strays: releases.filter((e) => !throwing.has(e.drill)).length, drills };
}

export const median = (v) => (v.length ? [...v].sort((a, b) => a - b)[v.length >> 1] : NaN);
export const spread = (v) => {
  if (v.length < 2) return 0;
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length);
};
