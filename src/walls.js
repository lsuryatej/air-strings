// Wallpapers, unlocked by total baskets. color: the wall. mural: the big score
// painted on it. paint: one tile of the pattern, 512 pixels for `size` metres.
const each = (step, draw) => {
  for (let y = 0; y < 512; y += step) for (let x = 0; x < 512; x += step) draw(x, y);
};

export const WALLS = [
  { id: 'sage', name: 'Sage paint', at: 0, color: '#c9cfc4', mural: '#b2baac' },
  {
    id: 'stripes',
    name: 'Deckchair',
    at: 5,
    color: '#ecdcc0',
    mural: '#c98f62',
    size: 1.6,
    paint(g) {
      g.fillStyle = '#e2c8a0';
      for (let x = 0; x < 512; x += 128) g.fillRect(x, 0, 64, 512);
    },
  },
  {
    id: 'squares',
    name: 'Maths book',
    at: 30,
    color: '#eef0ec',
    mural: '#a9bccb',
    size: 2,
    paint(g) {
      g.fillStyle = '#c6d6de';
      for (let i = 0; i < 512; i += 64) {
        g.fillRect(i, 0, 3, 512);
        g.fillRect(0, i, 512, 3);
      }
    },
  },
  {
    id: 'terrazzo',
    name: 'Terrazzo',
    at: 50,
    color: '#e8ddd2',
    mural: '#c7a48f',
    size: 2.4,
    paint(g) {
      const colors = ['#c65f3f', '#5e7f73', '#d9a94e', '#8d9aa3', '#b98f7a'];
      each(64, (x, y) => {
        const k = (x * 7 + y * 13) / 64;
        g.save();
        g.translate(x + 14 + (k * 11) % 36, y + 14 + (k * 17) % 36);
        g.rotate(k);
        g.fillStyle = colors[k % 5];
        const s = 7 + (k * 5) % 9;
        g.beginPath();
        g.moveTo(-s, -s * 0.6); g.lineTo(s * 0.7, -s * 0.8); g.lineTo(s, s * 0.4); g.lineTo(-s * 0.3, s * 0.8);
        g.fill();
        g.restore();
      });
    },
  },
  {
    id: 'garden',
    name: 'Garden',
    at: 80,
    color: '#38533f',
    mural: '#5f7f60',
    size: 1.8,
    paint(g) {
      each(128, (x, y) => {
        g.save();
        g.translate(x + 64, y + 64);
        g.rotate(((x + y * 2) / 128) * 0.9);
        g.strokeStyle = g.fillStyle = '#6d9068';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(0, 50); g.lineTo(0, -44);
        g.stroke();
        for (const [px, py, a] of [[0, -44, 0], [14, -16, 0.8], [-14, -16, -0.8], [15, 14, 0.9], [-15, 14, -0.9]]) {
          g.beginPath();
          g.ellipse(px, py, 8, 19, a, 0, 7);
          g.fill();
        }
        g.restore();
      });
    },
  },
  {
    id: 'stars',
    name: 'Planetarium',
    at: 120,
    color: '#26304a',
    mural: '#4d5c85',
    size: 3,
    paint(g) {
      g.strokeStyle = '#5e6d97';
      g.lineWidth = 2;
      let last = null;
      each(64, (x, y) => {
        const k = (x * 5 + y * 11) / 64;
        const at = [x + 8 + (k * 19) % 48, y + 8 + (k * 23) % 48];
        g.fillStyle = k % 6 ? '#c9d2ec' : '#f2cf7a';
        g.beginPath();
        g.arc(...at, k % 6 ? 2.2 : 4.5, 0, 7);
        g.fill();
        if (last && k % 5 === 1 && x) {
          g.beginPath();
          g.moveTo(...last); g.lineTo(...at);
          g.stroke();
        }
        last = at;
      });
    },
  },
];

export const wall = (id) => WALLS.find((w) => w.id === id) ?? WALLS[0];

export function tile(w, canvas) {
  Object.assign(canvas, { width: 512, height: 512 });
  const g = canvas.getContext('2d');
  g.fillStyle = w.color;
  g.fillRect(0, 0, 512, 512);
  w.paint?.(g);
  return canvas;
}
