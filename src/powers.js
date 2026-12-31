// Power-ups hang in the way of a throw now and then. Hit one to have it from the next throw on.
// throws: how long it lasts. Without it, it works at once or until it is used.
// icon: a line drawing on a 24 by 24 grid.
export const POWERS = [
  { id: 'wide', name: 'Wide bin', throws: 3, note: 'The bin is wider for 3 throws', color: '#2f5d62', icon: 'M3 12h18M7 7.5 2.8 12 7 16.5M17 7.5l4.2 4.5-4.2 4.5' },
  { id: 'magnet', name: 'Magnet', throws: 2, note: 'The bin pulls the ball in for 2 throws', color: '#b3262e', icon: 'M5 3.5V12a7 7 0 0 0 14 0V3.5h-4.5V12a2.5 2.5 0 0 1-5 0V3.5zM5 8h4.5M14.5 8H19' },
  { id: 'calm', name: 'Fans off', throws: 5, note: 'No wind for 5 throws', color: '#3f6d9a', icon: 'M3 9h10a2.8 2.8 0 1 0-2.8-2.8M3 14.5h13a2.8 2.8 0 1 1-2.8 2.8M4 21 20 4' },
  { id: 'sheet', name: 'Extra sheet', note: 'One more sheet', color: '#4d7a52', icon: 'M6 3h8l4.5 4.5V21H6zM12.2 10v7M8.7 13.5h7' },
  { id: 'double', name: 'Double points', throws: 3, note: 'Everything counts twice for 3 throws', color: '#9a6a12', icon: 'M3.5 9l6.5 8M10 9l-6.5 8M13.8 8.6a3.2 3.2 0 1 1 5.6 2.2L13.8 17h6.7' },
  { id: 'net', name: 'Safety net', note: 'Your next miss costs nothing', color: '#5c5470', icon: 'M12 2.8l7.5 3V11c0 5-3.2 8.3-7.5 10.2C7.7 19.3 4.5 16 4.5 11V5.8zM8.6 11.8l2.5 2.5 4.5-4.8' },
  { id: 'spring', name: 'Springy floor', throws: 3, note: 'For 3 throws, a ball that lands short bounces towards the bin', color: '#a34a78', icon: 'M6.5 21h11M8 18l8-2.8-8-2.8 8-2.8-8-2.8M6.5 4h11' },
];
export const power = (id) => POWERS.find((p) => p.id === id);
