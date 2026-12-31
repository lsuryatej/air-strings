// Bins to throw into, all the same size. at, feat: what unlocks it, as for the balls.
// color, rim: the side and the hoop round the top. paint: the side, 1024 by 256, seen once around.
// wire: see-through mesh. brim, handles, glow: things added to the plain shape.
const fill = (g, color) => {
  g.fillStyle = color;
  g.fillRect(0, 0, 1024, 256);
};

export const BINS = [
  { id: 'wire', name: 'Wire basket', at: 0, color: '#2f3431', rim: '#e4572e', wire: true },
  {
    id: 'popcorn',
    name: 'Popcorn tub',
    at: 154,
    rim: '#f6efdf',
    paint(g) {
      fill(g, '#f6efdf');
      g.fillStyle = '#b8322c';
      for (let x = 0; x < 1024; x += 128) g.fillRect(x, 0, 64, 256);
      g.fillStyle = '#f6efdf';
      for (const x of [0, 512, 1024]) {
        g.beginPath();
        g.ellipse(x, 128, 92, 54, 0, 0, 7);
        g.fill();
      }
      g.fillStyle = '#b8322c';
      g.font = '700 58px Outfit, sans-serif';
      g.textAlign = 'center';
      for (const x of [0, 512, 1024]) g.fillText('POP', x, 149);
    },
  },
  {
    id: 'pot',
    name: 'Flower pot',
    at: 225,
    rim: '#b4623c',
    roughness: 0.95,
    paint(g) {
      fill(g, '#bf6d45');
      g.fillStyle = '#b4623c';
      g.fillRect(0, 0, 1024, 58);
      g.fillStyle = '#94502f';
      g.fillRect(0, 58, 1024, 6);
      g.strokeStyle = '#ecd2b3';
      g.lineWidth = 8;
      g.beginPath();
      for (let x = 0; x <= 1024; x += 8) g.lineTo(x, 150 + 22 * Math.asin(Math.sin((x / 1024) * Math.PI * 24)));
      g.stroke();
    },
  },
  {
    id: 'barrel',
    name: 'Barrel',
    at: 308,
    rim: '#4b4d4c',
    paint(g) {
      for (let i = 0; i < 24; i++) {
        g.fillStyle = `hsl(${27 + (i % 3) * 2} 42% ${35 + ((i * 7) % 5) * 2.2}%)`;
        g.fillRect((i * 1024) / 24, 0, 43, 256);
        g.fillStyle = 'rgb(45 25 10 / 0.55)';
        g.fillRect((i * 1024) / 24, 0, 3, 256);
      }
      for (const y of [30, 196]) {
        g.fillStyle = '#4b4d4c';
        g.fillRect(0, y, 1024, 26);
        g.fillStyle = '#8b8d8a';
        for (let x = 20; x < 1024; x += 128) g.fillRect(x, y + 9, 8, 8);
      }
    },
  },
  {
    id: 'cup',
    name: 'Coffee cup',
    at: 405,
    rim: '#f4efe4',
    paint(g) {
      fill(g, '#f4efe4');
      g.fillStyle = '#8a5a35';
      g.fillRect(0, 74, 1024, 118);
      g.fillStyle = '#7b4f2d';
      for (let x = 0; x < 1024; x += 16) g.fillRect(x, 74, 5, 118);
      g.fillStyle = '#f4efe4';
      for (const x of [0, 512, 1024]) {
        g.beginPath();
        g.arc(x, 133, 42, 0, 7);
        g.fill();
      }
      g.fillStyle = '#5a3820';
      for (const x of [0, 512, 1024]) {
        for (const s of [-1, 1]) {
          g.beginPath();
          g.ellipse(x + s * 9, 133, 9, 24, 0.35, 0, 7);
          g.fill();
        }
      }
    },
  },
  {
    id: 'hat',
    name: 'Top hat',
    at: 530,
    rim: '#24262c',
    brim: true,
    roughness: 0.6,
    paint(g) {
      fill(g, '#24262c');
      g.fillStyle = '#8f2436';
      g.fillRect(0, 26, 1024, 52);
    },
  },
  { id: 'gold', name: 'Golden bin', at: 600, color: '#eab62f', rim: '#f4cf62', handles: true, roughness: 0.3, metalness: 0.35 },
  { id: 'cauldron', name: 'Cauldron', feat: 'run40', color: '#2b2f33', rim: '#3a4046', handles: true, glow: '#7ddb5a', roughness: 0.6 },
];
export const bin = (id) => BINS.find((b) => b.id === id) ?? BINS[0];
