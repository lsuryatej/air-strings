import { ROOMS, room } from './rooms.js';

// Every ball you can throw. at: total baskets that unlock it. find: the hidden
// target that unlocks it. all: the room whose targets must all be found. note: what makes it play differently, if anything.
// wind: how hard the wind pushes it. bounce: it may land in off the floor.
// soft: falls in when it clips a rim. extra: bonus points for each basket.
const fill = (g, color) => {
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 256);
};
const dots = (g, color, gap, r) => {
  g.fillStyle = color;
  for (let y = 0; y < 256; y += gap) {
    for (let x = 0; x < 256; x += gap) {
      g.beginPath();
      g.arc(x + (y / gap % 2 ? gap / 2 : 0) + gap / 4, y + gap / 2, r, 0, 7);
      g.fill();
    }
  }
};
const lines = (g, color, gap, width, vertical = false) => {
  g.fillStyle = color;
  for (let i = gap / 2; i < 256; i += gap) vertical ? g.fillRect(i, 0, width, 256) : g.fillRect(0, i, 256, width);
};

export const PAPERS = [
  { id: 'notepad', name: 'Notepad', at: 0, color: '#fbf8f0' },
  {
    id: 'newspaper',
    name: 'Newspaper',
    at: 15,
    note: 'Heavy. Wind pushes it half as much.',
    wind: 0.5,
    paint(g) {
      fill(g, '#e4dfd0');
      g.fillStyle = '#3b3a37';
      for (let c = 0; c < 4; c++) {
        g.fillRect(c * 64 + 5, 6, 54, 12);
        for (let y = 26; y < 250; y += 8) g.fillRect(c * 64 + 5, y, 34 + ((y * 7 + c * 31) % 20), 3);
      }
    },
  },
  {
    id: 'blueprint',
    name: 'Blueprint',
    at: 40,
    paint(g) {
      fill(g, '#2c5c93');
      g.strokeStyle = '#c4dcf2';
      for (let i = 0; i <= 256; i += 16) {
        g.lineWidth = i % 64 ? 0.8 : 2.4;
        g.beginPath();
        g.moveTo(i, 0); g.lineTo(i, 256);
        g.moveTo(0, i); g.lineTo(256, i);
        g.stroke();
      }
    },
  },
  {
    id: 'music',
    name: 'Sheet music',
    at: 65,
    paint(g) {
      fill(g, '#f6eed8');
      g.fillStyle = '#26231f';
      for (let staff = 14; staff < 256; staff += 62) {
        for (let k = 0; k < 5; k++) g.fillRect(0, staff + k * 7, 256, 1.6);
        for (let x = 16; x < 256; x += 30) {
          const y = staff + ((x * 5 + staff) % 5) * 7;
          g.beginPath();
          g.ellipse(x, y, 6, 4.4, -0.4, 0, 7);
          g.fill();
          g.fillRect(x + 4, y - 24, 2, 24);
        }
      }
    },
  },
  { id: 'gold', name: 'Gold leaf', at: 90, color: '#eab62f', roughness: 0.28, metalness: 0.35 },
  {
    id: 'socks',
    name: 'Rolled socks',
    find: 'boot',
    note: 'Soft. Falls in when it clips the rim.',
    soft: true,
    paint(g) {
      fill(g, '#efe6d2');
      lines(g, '#b8402a', 32, 11);
      lines(g, '#2f5d62', 64, 7);
    },
  },
  {
    id: 'lantern',
    name: 'Lantern paper',
    find: 'lamp',
    note: 'Glows, so you can follow it at night.',
    color: '#ffd28a',
    glow: '#ff9a3c',
  },
  {
    id: 'gift',
    name: 'Gift wrap',
    find: 'box',
    paint(g) {
      fill(g, '#b3262e');
      dots(g, '#fff4dc', 32, 6);
      g.fillStyle = '#eab62f';
      g.fillRect(112, 0, 26, 256);
      g.fillRect(0, 112, 256, 26);
    },
  },
  {
    id: 'sticky',
    name: 'Sticky notes',
    find: 'drawer',
    paint(g) {
      const colors = ['#ffe066', '#ff9eb0', '#8fdcc4', '#ffb469'];
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          g.fillStyle = colors[(x + y * 3) % 4];
          g.fillRect(x * 64, y * 64, 64, 64);
          g.fillStyle = 'rgb(40 40 40 / 0.6)';
          for (let k = 0; k < 3; k++) g.fillRect(x * 64 + 10, y * 64 + 20 + k * 13, 26 + ((x * 7 + k * 9) % 18), 3);
        }
      }
    },
  },
  {
    id: 'napkin',
    name: 'Coffee napkin',
    find: 'mug',
    note: 'Light. Wind pushes it more, but baskets score 1 extra.',
    wind: 1.6,
    extra: 1,
    paint(g) {
      fill(g, '#f7f1e6');
      g.strokeStyle = 'rgb(121 72 32 / 0.75)';
      for (const [x, y, r] of [[70, 80, 42], [180, 150, 52], [60, 215, 30], [215, 40, 26]]) {
        g.lineWidth = 9;
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.stroke();
      }
    },
  },
  {
    id: 'leaf',
    name: 'Banana leaf',
    find: 'plant',
    paint(g) {
      fill(g, '#5f9a4e');
      lines(g, '#3f7738', 18, 4);
      lines(g, '#c5dc8d', 128, 9, true);
    },
  },
  {
    id: 'foil',
    name: 'Tin foil',
    find: 'vacuum',
    note: 'Springy. It can go in off the floor.',
    bounce: true,
    color: '#dfe4e6',
    roughness: 0.2,
    metalness: 0.55,
  },
  {
    id: 'map',
    name: 'Treasure map',
    all: 'study',
    paint(g) {
      fill(g, '#dcbc83');
      g.strokeStyle = '#7a4a22';
      g.lineWidth = 5;
      g.setLineDash([14, 10]);
      g.beginPath();
      g.moveTo(10, 220);
      g.bezierCurveTo(90, 60, 150, 250, 210, 60);
      g.stroke();
      g.setLineDash([]);
      g.strokeStyle = '#b3262e';
      g.lineWidth = 12;
      for (const [x, y] of [[200, 48], [60, 100], [130, 200]]) {
        g.beginPath();
        g.moveTo(x - 16, y - 16); g.lineTo(x + 16, y + 16);
        g.moveTo(x + 16, y - 16); g.lineTo(x - 16, y + 16);
        g.stroke();
      }
    },
  },
  {
    id: 'memo',
    name: 'Secret memo',
    find: 'briefcase',
    paint(g) {
      fill(g, '#f3efe2');
      g.fillStyle = '#2b2b2b';
      for (let y = 14; y < 256; y += 18) {
        g.fillRect(12, y, 60 + ((y * 3) % 50), 11);
        g.fillRect(140, y, 40 + ((y * 7) % 60), y % 4 ? 3 : 11);
      }
      g.fillStyle = '#b3262e';
      g.fillRect(0, 118, 256, 26);
    },
  },
  {
    id: 'printout',
    name: 'Printout',
    find: 'printer',
    paint(g) {
      fill(g, '#f7faf3');
      lines(g, '#bfdcc0', 42, 21);
      g.fillStyle = '#59645a';
      for (let y = 6; y < 256; y += 11) for (let x = 24; x < 220; x += 9) if ((x * 7 + y * 3) % 5) g.fillRect(x, y, 5, 4);
      dots(g, '#8c968d', 256, 5);
    },
  },
  {
    id: 'origami',
    name: 'Origami',
    find: 'bowl',
    note: 'Folded tight. Wind hardly moves it.',
    wind: 0.3,
    paint(g) {
      fill(g, '#1f6f78');
      g.strokeStyle = '#f3e3c3';
      g.lineWidth = 4;
      for (let y = 0; y <= 288; y += 32) {
        for (let x = (y / 32) % 2 ? 0 : 32; x <= 288; x += 64) {
          for (const k of [30, 20, 10]) {
            g.beginPath();
            g.arc(x, y, k, Math.PI, 0);
            g.stroke();
          }
        }
      }
    },
  },
  {
    id: 'roadmap',
    name: 'Road map',
    find: 'helmet',
    paint(g) {
      fill(g, '#e6ead2');
      g.fillStyle = '#a9cfe0';
      g.fillRect(150, 0, 60, 256);
      for (const [color, width, points] of [
        ['#ffffff', 9, [[0, 40], [256, 70]]], ['#ffffff', 9, [[60, 0], [90, 256]]], ['#ffffff', 9, [[0, 200], [256, 170]]],
        ['#e58a2e', 15, [[0, 120], [110, 100], [256, 130]]], ['#c23b34', 11, [[230, 0], [120, 140], [130, 256]]],
      ]) {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        points.forEach((p) => g.lineTo(...p));
        g.stroke();
      }
    },
  },
  {
    id: 'crossword',
    name: 'Crossword',
    find: 'pens',
    paint(g) {
      fill(g, '#fbfaf5');
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          g.strokeStyle = g.fillStyle = '#24262a';
          g.lineWidth = 2;
          g.strokeRect(x * 32, y * 32, 32, 32);
          if ((x * 3 + y * 5) % 7 < 2) g.fillRect(x * 32, y * 32, 32, 32);
          else if ((x + y) % 3) {
            g.fillStyle = '#2c5c93';
            g.font = '600 22px Outfit, sans-serif';
            g.fillText('PAPERTOSS'[(x + y * 3) % 9], x * 32 + 9, y * 32 + 25);
          }
        }
      }
    },
  },
  {
    id: 'airmail',
    name: 'Air mail',
    find: 'cart',
    note: 'Light. Wind pushes it more, but baskets score 1 extra.',
    wind: 1.6,
    extra: 1,
    paint(g) {
      fill(g, '#f8f5ec');
      for (const top of [0, 118]) {
        for (let x = -20; x < 256; x += 56) {
          for (const [k, color] of [[0, '#b3262e'], [28, '#2c5c93']]) {
            g.fillStyle = color;
            g.beginPath();
            g.moveTo(x + k, top + 22); g.lineTo(x + k + 10, top); g.lineTo(x + k + 26, top); g.lineTo(x + k + 16, top + 22);
            g.fill();
          }
        }
      }
      g.fillStyle = '#4a4a48';
      for (const [x, y, w] of [[90, 60, 90], [90, 76, 110], [90, 92, 60], [90, 180, 100], [90, 196, 70]]) g.fillRect(x, y, w, 4);
    },
  },
  {
    id: 'chart',
    name: 'Star chart',
    all: 'office',
    note: 'Glows in the dark.',
    glow: '#33508f',
    paint(g) {
      fill(g, '#1c2747');
      g.strokeStyle = '#8fa3d6';
      g.lineWidth = 2.5;
      let last = null;
      for (let i = 0; i < 34; i++) {
        const at = [(i * 83) % 256, (i * 57 + 20) % 256];
        g.fillStyle = i % 4 ? '#f4f1de' : '#ffd166';
        g.beginPath();
        g.arc(...at, i % 4 ? 4 : 8, 0, 7);
        g.fill();
        if (last && i % 3) {
          g.beginPath();
          g.moveTo(...last); g.lineTo(...at);
          g.stroke();
        }
        last = at;
      }
    },
  },
];

export const paper = (id) => PAPERS.find((p) => p.id === id) ?? PAPERS[0];

// total: baskets thrown so far. found: ids of hidden targets hit so far.
export const owned = (p, { total, found }) =>
  p.all ? room(p.all).targets.every((t) => found.includes(t.id)) : p.find ? found.includes(p.find) : total >= p.at;

// Finding a target, or all of them, in this room unlocks the ball. Nothing for the others.
export const homeOf = (p) => (p.all ? room(p.all) : p.find ? ROOMS.find((r) => r.targets.some((t) => t.id === p.find)) : null);
