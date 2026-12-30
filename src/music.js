// Lengths are fractions of the camera frame's width.
export const MIN_LEN = 0.1;
export const MAX_LEN = 0.72;

const NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

function build(low, high, classes) {
  const notes = [];
  for (let m = high; m >= low; m--) if (classes.includes(m % 12)) notes.push(m);
  return notes; // high to low, so a longer string gets a later entry
}

export const SCALES = {
  five: build(36, 91, [0, 2, 3, 7, 8]), // C2 to G6, 24 notes
  twelve: build(48, 72, [...Array(12).keys()]), // C3 to C5, 25 notes
};

export const noteName = (midi) => NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
export const frequency = (midi) => 440 * 2 ** ((midi - 69) / 12);

// `previous` makes the current note slightly sticky, so hand jitter at a
// boundary does not flip between two notes.
export function noteForLength(length, mode, previous = null) {
  const notes = SCALES[mode];
  const pos = ((length - MIN_LEN) / (MAX_LEN - MIN_LEN)) * (notes.length - 1);
  const held = notes.indexOf(previous);
  if (held >= 0 && Math.abs(pos - held) < 0.65) return previous;
  return notes[Math.max(0, Math.min(notes.length - 1, Math.round(pos)))];
}
