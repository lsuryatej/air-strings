// Five throws a day, the same for everyone.
export const THROWS = 5;

export const dayOf = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

// day: like 2026-12-30. Returns where the bin stands and how the wind blows for each throw.
export function throwsFor(day) {
  let s = 2166136261;
  // The game's first name. Changing it would change everyone's throws.
  for (const c of `paper toss ${day}`) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  const random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const either = () => random() * 2 - 1;
  // Starts friendly, then moves about, then adds wind.
  return Array.from({ length: THROWS }, (_, i) => ({
    z: 3.4 + either() * (0.3 + i * 0.24),
    x: either() * i * 0.17,
    wind: i < 2 ? 0 : Math.round(Math.sign(either()) * (1.4 + random() * (i - 1) * 0.8) * 10) / 10,
  }));
}

// marks: one of 'miss', 'in', 'centre' or 'find' for each throw. Text to paste to a friend.
// how: like 'by hand', because the two ways to play are not equally hard.
export function resultText(day, score, marks, link, how) {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const sign = { miss: '○', in: '●', centre: '◎', find: '◆' };
  return `Air Toss ${how}, ${date}: ${score} ${score === 1 ? 'point' : 'points'}\n${marks.map((k) => sign[k]).join(' ')}\n${link}`;
}
