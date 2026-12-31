// Reports on training room recordings.   node tools/read-flicks.js [file]
import { readFileSync, readdirSync } from 'node:fs';
import { analyse, median, spread } from '../src/flick-report.js';

const folder = new URL('../recordings/', import.meta.url);
const files = process.argv[2] ? [process.argv[2]] : readdirSync(folder).filter((f) => f.endsWith('.json')).sort().reverse().map((f) => new URL(f, folder));
const recording = files.map((f) => JSON.parse(readFileSync(f))).find((r) => r.kind !== 'aim'); // aim tests are read by read-aim.js
const pct = (v) => `${Math.round(v * 100)}%`;
const n = (v) => (Number.isFinite(v) ? v.toFixed(2) : '-');

const a = analyse(recording);
console.log(`camera ${a.fps.toFixed(0)} fps, hand seen ${pct(a.seen)}, plain pinches taken for throws: ${a.strays}`);
console.table(
  Object.fromEntries(
    Object.entries(a.drills).map(([id, d]) => [id, {
      caught: `${d.caught}/${d.reps}`,
      extra: d.extra,
      speed: n(median(d.speeds)),
      'speed varies': pct(spread(d.speeds) / (median(d.speeds) || 1)),
      aim: n(median(d.aims)),
      'aim varies': n(spread(d.aims)),
    }]),
  ),
);
