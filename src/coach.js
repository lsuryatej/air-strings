import { View } from './draw.js';

// A paper hand that shows the throw over and over: pinch, flick up, let go.
// Points are in palm lengths from the wrist, in the order the hand model uses.
const OPEN = [
  [0, 0], [-0.28, -0.18], [-0.5, -0.42], [-0.68, -0.64], [-0.82, -0.85],
  [-0.26, -0.95], [-0.34, -1.35], [-0.38, -1.6], [-0.41, -1.82],
  [0, -1], [0, -1.45], [0, -1.74], [0, -1.98],
  [0.22, -0.93], [0.28, -1.33], [0.31, -1.6], [0.33, -1.82],
  [0.42, -0.8], [0.53, -1.08], [0.59, -1.28], [0.64, -1.47],
];
const PINCH = OPEN.map((p, i) => ({ 3: [-0.6, -0.72], 4: [-0.56, -1.03], 6: [-0.5, -1.29], 7: [-0.63, -1.2], 8: [-0.6, -1.03] })[i] ?? p);
const STEPS = [0, 1500, 2050]; // when each step begins
const LOOP = 3900;
const PALM = 0.25;
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => ((v = clamp(v)), v * v * (3 - 2 * v));

export class Coach {
  // steps: the list items to light up in turn.
  constructor(canvas, steps = []) {
    this.view = new View(canvas);
    this.steps = steps;
  }

  draw(t, still = false) {
    const { view } = this;
    view.layout(0.8);
    const { g, canvas, size, ox, oy } = view;
    const now = still ? 1200 : t % LOOP;
    const step = STEPS.findLastIndex((s) => now >= s);
    if (this.step !== step) {
      this.step = step;
      this.steps.forEach((el, i) => el.classList.toggle('now', !still && i === step));
    }

    const closed = smooth((now - 350) / 450) * (1 - smooth((now - 2050) / 130));
    const lift = smooth((now - 1500) / 640) * (1 - smooth((now - 3100) / 600));
    const wrist = { x: 0.35, y: 0.8 - lift * 0.2 };
    const points = OPEN.map(([x, y], i) => ({
      x: wrist.x + PALM * (x + (PINCH[i][0] - x) * closed),
      y: wrist.y + PALM * (y + (PINCH[i][1] - y) * closed),
    }));

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(1, 0, 0, 1, ox, oy);
    this.#bin(g, size, now);
    const flying = clamp((now - 2080) / 720);
    if (now > 700 && flying < 1) {
      const from = { x: wrist.x - PALM * 0.62, y: wrist.y - PALM * 1.12 };
      const x = from.x + (0.84 - from.x) * flying;
      const y = from.y + (0.42 - from.y) * flying - 0.62 * flying * (1 - flying);
      if (flying) this.#ball(g, x * size, y * size, size * (0.062 - 0.02 * flying), flying * 5);
      view.paperHand({ points, size: PALM }, false, 1.35);
      if (!flying) this.#ball(g, x * size, y * size, size * 0.062, 0);
    } else view.paperHand({ points, size: PALM }, false, 1.35);
  }

  #ball(g, x, y, r, turn) {
    const corner = (i) => [x + Math.cos(turn + i * 0.9) * r * (i % 2 ? 1 : 0.88), y + Math.sin(turn + i * 0.9) * r * (i % 2 ? 1 : 0.88)];
    ['#fffdf6', '#efeadc', '#d3cdbc', '#c3bca9', '#d9d4c5', '#f4f0e4', '#fffdf6'].forEach((color, i) => {
      g.fillStyle = g.strokeStyle = color;
      g.beginPath();
      g.moveTo(x + r * 0.1, y - r * 0.12);
      g.lineTo(...corner(i));
      g.lineTo(...corner(i + 1));
      g.closePath();
      g.fill();
      g.stroke();
    });
  }

  #bin(g, size, now) {
    const [x, y, w] = [0.84 * size, 0.42 * size, 0.1 * size];
    const h = size * 0.24;
    const hit = clamp((now - 2790) / 350);
    g.save();
    g.translate(x, y + h);
    g.rotate(hit && hit < 1 ? 0.07 * Math.sin(hit * 14) * (1 - hit) : 0);
    g.translate(0, -h);
    g.fillStyle = '#2f3431';
    g.beginPath();
    g.moveTo(-w, 0);
    g.lineTo(w, 0);
    g.lineTo(w * 0.72, h);
    g.lineTo(-w * 0.72, h);
    g.fill();
    g.strokeStyle = '#e4572e';
    g.lineWidth = size * 0.012;
    g.beginPath();
    g.ellipse(0, 0, w, w * 0.24, 0, 0, 7);
    g.fill();
    g.stroke();
    g.restore();
  }
}
