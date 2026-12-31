// Wallpapers. at: total baskets that unlock it. feat: or the challenge that does. color: the wall. mural: the big score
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
  {
    id: 'brick',
    name: 'Old brick',
    at: 142,
    color: '#a9614a',
    mural: '#d9b7a2',
    size: 1.5,
    paint(g) {
      each(64, (x, y) => {
        if (x % 128) return;
        const k = (x * 3 + y * 5) / 64;
        g.fillStyle = `hsl(${13 + (k % 3) * 2} ${36 + (k % 4) * 3}% ${41 + ((k * 7) % 5) * 2.2}%)`;
        const from = x + (y % 128 ? 64 : 0);
        for (const at of [from, from - 512]) g.fillRect(at + 3, y + 3, 122, 58);
      });
      g.fillStyle = '#c4a994';
      for (let y = 0; y < 512; y += 64) {
        g.fillRect(0, y - 3, 512, 6);
        for (let x = y % 128 ? 64 : 0; x <= 512; x += 128) g.fillRect(x - 3, y, 6, 64);
      }
    },
  },
  {
    id: 'lemons',
    name: 'Lemon grove',
    at: 182,
    color: '#dfe9e4',
    mural: '#9fbcae',
    size: 1.7,
    paint(g) {
      each(256, (x, y) => {
        for (const [dx, dy, turn] of [[70, 80, 0.5], [198, 208, -0.7]]) {
          g.save();
          g.translate(x + dx, y + dy);
          g.rotate(turn + (x + y) / 400);
          g.fillStyle = '#5f8a5a';
          for (const s of [-1, 1]) {
            g.beginPath();
            g.ellipse(s * 26, -46, 11, 30, s * 1, 0, 7);
            g.fill();
          }
          g.fillStyle = '#efcb3e';
          g.beginPath();
          g.ellipse(0, 0, 29, 37, 0, 0, 7);
          g.ellipse(0, 36, 8, 9, 0, 0, 7);
          g.fill();
          g.fillStyle = '#f7e07a';
          g.beginPath();
          g.ellipse(-10, -9, 6, 13, 0.4, 0, 7);
          g.fill();
          g.restore();
        }
      });
    },
  },
  {
    id: 'clouds',
    name: 'Clear sky',
    at: 240,
    color: '#9cc3da',
    mural: '#7ba9c5',
    size: 3.4,
    paint(g) {
      g.fillStyle = '#f3f7f7';
      for (const [x, y, s] of [[120, 110, 1], [370, 220, 1.25], [170, 390, 0.85], [430, 450, 0.6]]) {
        for (const [dx, dy, r] of [[-52, 8, 26], [-20, -12, 36], [22, -4, 30], [54, 10, 22]]) {
          g.beginPath();
          g.arc(x + dx * s, y + dy * s, r * s, 0, 7);
          g.fill();
        }
        g.beginPath();
        g.roundRect(x - 78 * s, y + 6 * s, 154 * s, 28 * s, 14 * s);
        g.fill();
      }
    },
  },
  {
    id: 'waves',
    name: 'Rolling waves',
    at: 290,
    color: '#24566b',
    mural: '#7fb0ba',
    size: 1.6,
    paint(g) {
      // Drawn from the top down, so each row covers the feet of the last.
      for (let row = -1; row <= 17; row++) {
        for (let x = row % 2 ? 0 : 64; x <= 576; x += 128) {
          [64, 48, 32, 16].forEach((r, i) => {
            g.fillStyle = i % 2 ? '#24566b' : '#4d8291';
            g.beginPath();
            g.arc(x, row * 32 + 32, r, Math.PI, 0);
            g.fill();
          });
        }
      }
    },
  },
  {
    id: 'diner',
    name: 'Diner tiles',
    at: 365,
    color: '#f0e9dc',
    mural: '#c9564a',
    size: 1.4,
    paint(g) {
      g.fillStyle = '#8fc0b8';
      each(128, (x, y) => (x + y) % 256 || g.fillRect(x, y, 128, 128));
      g.fillStyle = '#d9d2c4';
      for (let i = 0; i < 512; i += 128) {
        g.fillRect(i - 1.5, 0, 3, 512);
        g.fillRect(0, i - 1.5, 512, 3);
      }
    },
  },
  {
    id: 'hills',
    name: 'Hill map',
    at: 450,
    color: '#e5dcc3',
    mural: '#b89f70',
    size: 2.6,
    paint(g) {
      g.strokeStyle = '#c3ad7f';
      for (const [cx, cy, big] of [[140, 150, 8], [390, 370, 9]]) {
        for (let k = 1; k <= big; k++) {
          g.lineWidth = k % 4 ? 2.5 : 5;
          g.beginPath();
          for (let a = 0; a <= 6.3; a += 0.1) {
            const r = k * 15 * (1 + 0.16 * Math.sin(a * 3 + cx) + 0.09 * Math.cos(a * 5 + k * 0.25));
            g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          }
          g.closePath();
          g.stroke();
        }
      }
    },
  },
  {
    id: 'skyline',
    name: 'City at dusk',
    at: 500,
    color: '#d98f6c',
    mural: '#f0c79a',
    size: 4.5,
    once: true, // one street, with only sky above it
    paint(g) {
      for (const [base, color, seed] of [[330, '#b56e62', 5], [512, '#5b4560', 7]]) {
        for (let i = 0, x = 0; x < 512; i++, x += 64) {
          const h = 90 + ((i * seed * 37) % 110);
          g.fillStyle = color;
          g.fillRect(x, base - h, 65, h);
          if ((i * seed) % 3 === 0) g.fillRect(x + 28, base - h - 26, 6, 26);
          g.fillStyle = '#f3cf86';
          for (let wy = base - h + 14; wy < base - 12; wy += 24) for (let wx = 10; wx < 56; wx += 17) if ((wx * 3 + wy + i) % 5 > 2) g.fillRect(x + wx, wy, 8, 12);
        }
        if (base === 330) {
          g.fillStyle = '#b56e62';
          g.fillRect(0, 328, 512, 190);
        }
      }
    },
  },
  {
    id: 'arcade',
    name: 'Arcade carpet',
    feat: 'both',
    color: '#2a2440',
    mural: '#6a5fa0',
    size: 2,
    paint(g) {
      const colors = ['#e2657e', '#42b6ab', '#f0c24b', '#7f8be0'];
      g.lineCap = 'round';
      each(128, (x, y) => {
        const k = (x + y * 3) / 128;
        g.save();
        g.translate(x + 64, y + 64);
        g.rotate(k * 1.1);
        g.strokeStyle = g.fillStyle = colors[k % 4];
        g.lineWidth = 9;
        g.beginPath();
        if (k % 3 === 0) for (let i = -30; i <= 30; i += 3) g.lineTo(i, 13 * Math.sin(i * 0.21));
        else if (k % 3 === 1) g.arc(0, 0, 19, 0, 7);
        else {
          g.moveTo(-20, 16); g.lineTo(0, -20); g.lineTo(20, 16);
          g.closePath();
        }
        g.stroke();
        g.restore();
        g.fillStyle = colors[(k + 2) % 4];
        g.fillRect(x + 6 + (k * 13) % 20, y + 8, 7, 7);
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
