// The training room's drills. Every repeat is timed, so a recording shows what
// the player was asked to do at each moment, even when detection fails.
const throwing = [
  { say: 'Pinch', phase: 'grab', ms: 1300 },
  { say: 'Throw!', phase: 'throw', ms: 1300 },
];
const holding = [
  { say: 'Pinch', phase: 'close', ms: 1100 },
  { say: 'Open', phase: 'open', ms: 1100 },
];

export const DRILLS = [
  { id: 'pinch', title: 'Pinch', text: 'Pinch your thumb and finger together, then open them. Keep your hand still.', reps: 3, beats: holding },
  { id: 'natural', title: 'Pinch and throw', text: 'Pinch, flick up and let go, as if the bin were a few steps away.', reps: 6, beats: throwing },
  { id: 'soft', title: 'Soft throws', text: 'Pinch, then lob it gently to a bin close by.', reps: 5, beats: throwing },
  { id: 'hard', title: 'Hard throws', text: 'Pinch, then throw it to the far side of the room.', reps: 5, beats: throwing },
  { id: 'left', title: 'Aim ahead and left', text: 'Pinch and throw forward, to a bin that stands a bit to your left.', reps: 5, beats: throwing },
  { id: 'right', title: 'Aim ahead and right', text: 'Pinch and throw forward, to a bin that stands a bit to your right.', reps: 5, beats: throwing },
];

export const INTRO_MS = 4500; // time to read each drill before it starts

export const duration = (drill) => INTRO_MS + drill.reps * drill.beats.reduce((n, b) => n + b.ms, 0);

// What is happening `ms` after the session began.
export function at(ms) {
  for (const [index, drill] of DRILLS.entries()) {
    if (ms >= duration(drill)) {
      ms -= duration(drill);
      continue;
    }
    if (ms < INTRO_MS) return { index, drill, phase: 'intro', left: INTRO_MS - ms };
    ms -= INTRO_MS;
    const cycle = drill.beats.reduce((n, b) => n + b.ms, 0);
    const rep = Math.floor(ms / cycle);
    ms -= rep * cycle;
    for (const beat of drill.beats) {
      if (ms < beat.ms) return { index, drill, rep, phase: beat.phase, say: beat.say, progress: ms / beat.ms };
      ms -= beat.ms;
    }
  }
  return null;
}
