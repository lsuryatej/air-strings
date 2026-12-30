// Public-domain tunes. Each step is "syllable note beats"; / starts a new line.
const HOT = 'Hot E4 1, cross D4 1, buns C4 2';
const TWINKLE = `Twin- C4 1, kle C4 1, twin- G4 1, kle G4 1, lit- A4 1, tle A4 1, star G4 2 /
  how F4 1, I F4 1, won- E4 1, der E4 1, what D4 1, you D4 1, are C4 2`;
const JINGLE = `Jin- E4 1, gle E4 1, bells E4 2, jin- E4 1, gle E4 1, bells E4 2 /
  jin- E4 1, gle G4 1, all C4 1.5, the D4 .5, way E4 4 /
  oh F4 1, what F4 1, fun F4 1.5, it F4 .5, is F4 1, to E4 1, ride E4 1, in E4 .5, a E4 .5`;

const SOURCES = [
  ['Hot Cross Buns', `${HOT} / ${HOT} /
    one C4 .5, a C4 .5, pen- C4 .5, ny C4 .5, two D4 .5, a D4 .5, pen- D4 .5, ny D4 .5 / ${HOT}`],
  ['Mary Had a Little Lamb', `Ma- E4 1, ry D4 1, had C4 1, a D4 1, lit- E4 1, tle E4 1, lamb E4 2 /
    lit- D4 1, tle D4 1, lamb D4 2, lit- E4 1, tle G4 1, lamb G4 2 /
    Ma- E4 1, ry D4 1, had C4 1, a D4 1, lit- E4 1, tle E4 1, lamb E4 1 /
    its E4 1, fleece D4 1, was D4 1, white E4 1, as D4 1, snow C4 4`],
  ['Ode to Joy', `- E4 1, - E4 1, - F4 1, - G4 1, - G4 1, - F4 1, - E4 1, - D4 1 /
    - C4 1, - C4 1, - D4 1, - E4 1, - E4 1.5, - D4 .5, - D4 2 /
    - E4 1, - E4 1, - F4 1, - G4 1, - G4 1, - F4 1, - E4 1, - D4 1 /
    - C4 1, - C4 1, - D4 1, - E4 1, - D4 1.5, - C4 .5, - C4 2`],
  ['Jingle Bells', `${JINGLE} /
    one- E4 1, horse D4 1, o- D4 1, pen E4 1, sleigh D4 2, hey! G4 2 / ${JINGLE} /
    one- G4 1, horse G4 1, o- F4 1, pen D4 1, sleigh C4 4`],
  ['Twinkle Twinkle Little Star', `${TWINKLE} /
    up G4 1, a- G4 1, bove F4 1, the F4 1, world E4 1, so E4 1, high D4 2 /
    like G4 1, a G4 1, dia- F4 1, mond F4 1, in E4 1, the E4 1, sky D4 2 / ${TWINKLE}`],
  ['Happy Birthday', `Hap- G4 .75, py G4 .25, birth- A4 1, day G4 1, to C5 1, you B4 2 /
    hap- G4 .75, py G4 .25, birth- A4 1, day G4 1, to D5 1, you C5 2 /
    hap- G4 .75, py G4 .25, birth- G5 1, day E5 1, dear C5 1, some- B4 1, one A4 2 /
    hap- F5 .75, py F5 .25, birth- E5 1, day C5 1, to D5 1, you C5 2`],
];

const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midiOf = (note) => STEPS[note[0]] + 12 * (Number(note[1]) + 1);

export const SONGS = SOURCES.map(([title, text]) => {
  const steps = text.split('/').flatMap((line, l) =>
    line.split(',').map((part) => {
      const [word, note, beats] = part.trim().split(/\s+/);
      return { word: word === '-' ? '' : word, midi: midiOf(note), beats: Number(beats), line: l };
    }),
  );
  // Players see strings numbered from low to high, never note names.
  const pitches = [...new Set(steps.map((s) => s.midi))].sort((a, b) => a - b);
  for (const s of steps) s.number = pitches.indexOf(s.midi) + 1;
  return { title, steps, pitches };
});

// One horizontal string per note, side by side like piano keys, rising to the right.
export function songStrings(song) {
  const n = song.pitches.length;
  const gap = 0.022;
  const width = Math.min(0.15, (0.9 - gap * (n - 1)) / n);
  const left = (1 - n * width - (n - 1) * gap) / 2;
  return song.pitches.map((midi, i) => {
    const x = left + i * (width + gap);
    const y = 0.36 - i * 0.01;
    return { midi, number: i + 1, a: { x, y }, b: { x: x + width, y } };
  });
}

// Waits for the right string, for as long as it takes.
export class Lesson {
  constructor(song) {
    this.song = song;
    this.index = 0;
    this.mistakes = 0;
  }

  get step() {
    return this.song.steps[this.index];
  }

  get done() {
    return this.index >= this.song.steps.length;
  }

  // How many taps in a row the current string needs.
  get repeats() {
    let n = 0;
    while (this.song.steps[this.index + n]?.midi === this.step?.midi && this.index + n < this.song.steps.length) n++;
    return n;
  }

  hit(midi) {
    if (this.done) return false;
    if (midi !== this.step.midi) {
      this.mistakes++;
      return false;
    }
    this.index++;
    return true;
  }
}
