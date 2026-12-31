// The rooms you can throw in. Units are metres: x right, y up, z away.
//
// targets: ordinary things that also catch paper. Nothing on screen says so:
// players find out by hitting one. y: height of the opening. floor: its inside
// bottom. drift: metres per second it moves to the right.
// through: paper drops out of the bottom again.
// solids: furniture that paper bounces off, as a middle and half sizes. board: the hoop's backboard.
export const ROOMS = [
  {
    id: 'study',
    name: 'Study',
    targets: [
      { id: 'boot', name: 'rain boot', points: 2, x: -1.55, z: 3.3, y: 0.42, floor: 0.02, radius: 0.15, base: 0.13 },
      { id: 'drawer', name: 'open drawer', points: 2, x: 1.5, z: 4.22, y: 0.68, floor: 0.5, radius: 0.19, base: 0.19 },
      { id: 'plant', name: 'plant pot', points: 3, x: 2.75, z: 5.4, y: 0.42, floor: 0.36, radius: 0.26, base: 0.24 },
      { id: 'lamp', name: 'floor lamp', points: 3, x: -1.4, z: 4.4, y: 1.5, floor: 1.32, radius: 0.22, base: 0.1 },
      { id: 'box', name: 'box on the bookcase', points: 4, x: -2.4, z: 5.4, y: 1.55, floor: 1.31, radius: 0.2, base: 0.2 },
      { id: 'vacuum', name: 'robot vacuum', points: 4, x: -5, z: 6.1, y: 0.32, floor: 0.12, radius: 0.2, base: 0.15, drift: 0.45 },
      { id: 'mug', name: 'coffee mug', points: 5, x: 2.12, z: 4.72, y: 0.97, floor: 0.77, radius: 0.12, base: 0.11 },
    ],
    solids: [
      { x: 1.85, y: 0.745, z: 4.8, w: 0.7, h: 0.025, d: 0.36 }, // desk top
      { x: 1.5, y: 0.6, z: 4.8, w: 0.24, h: 0.12, d: 0.36 }, // drawer unit
      { x: -2.4, y: 0.65, z: 5.4, w: 0.45, h: 0.65, d: 0.16 }, // bookcase
    ],
  },
  {
    id: 'office',
    name: 'Night office',
    locked: true, // opens once every goal is done
    targets: [
      { id: 'briefcase', name: 'open briefcase', points: 2, x: -1.35, z: 3.6, y: 0.17, floor: 0.02, radius: 0.21, base: 0.2 },
      { id: 'helmet', name: 'bike helmet', points: 2, x: 1.4, z: 3.3, y: 0.2, floor: 0.03, radius: 0.18, base: 0.1 },
      { id: 'printer', name: 'printer tray', points: 3, x: 1.55, z: 4.42, y: 0.9, floor: 0.79, radius: 0.18, base: 0.18 },
      { id: 'cart', name: 'mail cart', points: 4, x: -5, z: 6.1, y: 0.82, floor: 0.5, radius: 0.21, base: 0.2, drift: 0.55 },
      { id: 'bowl', name: 'fish bowl', points: 4, x: -2, z: 5, y: 1.44, floor: 1.13, radius: 0.16, base: 0.13 },
      { id: 'pens', name: 'pen pot', points: 5, x: 2.2, z: 4.6, y: 0.95, floor: 0.77, radius: 0.12, base: 0.11 },
    ],
    solids: [
      { x: 1.95, y: 0.745, z: 4.75, w: 0.75, h: 0.025, d: 0.38 }, // desk top
      { x: 1.55, y: 0.92, z: 4.82, w: 0.23, h: 0.15, d: 0.2 }, // printer
      { x: 2.25, y: 1.1, z: 4.98, w: 0.31, h: 0.19, d: 0.02 }, // screen
      { x: -2, y: 0.55, z: 5, w: 0.25, h: 0.55, d: 0.3 }, // filing cabinet
      { x: -1.35, y: 0.2, z: 3.84, w: 0.25, h: 0.17, d: 0.02 }, // briefcase lid
    ],
  },
  {
    id: 'garage',
    name: 'Garage',
    targets: [
      { id: 'tyre', name: 'stack of tyres', points: 2, x: -1.4, z: 3.3, y: 0.46, floor: 0.02, radius: 0.17, base: 0.17 },
      { id: 'hoop', name: 'hoop', points: 3, x: -2.1, z: 4.6, y: 1.85, floor: 1.52, radius: 0.21, base: 0.13, through: true },
      { id: 'toolbox', name: 'toolbox', points: 3, x: 1.5, z: 4.42, y: 0.95, floor: 0.79, radius: 0.18, base: 0.18 },
      { id: 'truck', name: 'toy truck', points: 4, x: -5, z: 6.1, y: 0.4, floor: 0.17, radius: 0.2, base: 0.19, drift: 0.6 },
      { id: 'tin', name: 'paint tin', points: 5, x: 2.15, z: 4.65, y: 0.99, floor: 0.77, radius: 0.12, base: 0.12 },
    ],
    solids: [
      { x: 1.9, y: 0.745, z: 4.75, w: 0.75, h: 0.025, d: 0.4 }, // workbench
      { x: -2.1, y: 2.12, z: 4.86, w: 0.42, h: 0.3, d: 0.02, board: true },
    ],
  },
];
export const room = (id) => ROOMS.find((r) => r.id === id) ?? ROOMS[0];

// Do each of these once, in any ordinary run, to open the locked room.
// done: looks at a basket and the game it was made in.
export const GOALS = [
  { id: 'dozen', name: 'Score 12 in one run', done: (e, game) => game.score >= 12 },
  { id: 'six', name: 'Get six in a row', done: (e) => e.streak >= 6 },
  { id: 'gust', name: 'Hit dead centre while the wind blows', done: (e, game) => e.centre && game.wind !== 0 },
];
