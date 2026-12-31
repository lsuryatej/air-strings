import { POWERS } from './powers.js';

// Do one of these once to unlock the ball, wallpaper or bin that names it.
// done: looks at a basket, the game it was made in and what is saved.
// daily: only counts in the daily throws. The others only count outside them.
export const FEATS = [
  { id: 'twins', name: 'Two dead centres in a row', done: (e, game) => game.centres >= 2 },
  { id: 'bank', name: 'Score off the furniture', done: (e) => e.trick === 'furniture' },
  { id: 'floor', name: 'Score off the floor', done: (e) => e.trick === 'floor' },
  { id: 'ten', name: 'Ten in a row', done: (e) => e.streak >= 10 },
  { id: 'seven', name: '7 points with one throw', done: (e) => e.points >= 7 },
  { id: 'powers', name: 'Catch every kind of power-up', done: (e, game, saved) => POWERS.every((p) => saved.powers.includes(p.id)) },
  { id: 'both', name: 'Score with two power-ups on', done: (e, game) => Object.keys(game.powers).length >= 2 },
  { id: 'run25', name: 'Score 25 in one run', done: (e, game) => game.score >= 25 },
  { id: 'run40', name: 'Score 40 in one run', done: (e, game) => game.score >= 40 },
  { id: 'gale', name: 'Score in a wind over 2.5', done: (e, game) => Math.abs(game.wind) > 2.5 },
  { id: 'night', name: 'Score 15 in the night office', done: (e, game) => game.room.id === 'office' && game.score >= 15 },
  { id: 'three', name: 'Hit three hidden targets in one run', done: (e, game) => game.hits.size >= 3 },
  { id: 'five', name: "Score with all of today's five throws", daily: true, done: (e, game) => game.marks.length === game.daily.length && !game.marks.includes('miss') },
];
export const feat = (id) => FEATS.find((f) => f.id === id);
